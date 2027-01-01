import { editarPersona, type Cambio, type Resultado } from "./arbol";
import { esSeguroAnterior, leerFecha, type FechaParcial } from "./fecha-parcial";
import type { ArbolConParejas } from "./pareja";
import { parejasDe, type ParejaDeFicha } from "./parejas-de-ficha";
import { primerVinculoIncompatible } from "./filiacion";
import { nacimientoValido, soloNombre, validarPersona, type EntradaPersona, type ErroresPersona, type Persona } from "./persona";
import type { PersonaId } from "./persona-id";
import { sinVacios } from "./sin-vacios";

export type ResultadoEdicion =
  | Resultado<"ficha_no_disponible">
  | { readonly ok: false; readonly motivo: "datos_no_validos"; readonly errores: ErroresPersona;
      readonly vinculo?: NonNullable<ReturnType<typeof primerVinculoIncompatible>>;
      readonly nombrados?: {
        readonly nacimiento?: ReturnType<typeof soloNombre>;
        readonly defuncion?: ReturnType<typeof soloNombre>;
      };
    };

type Edicion = { readonly entrada: EntradaPersona; readonly hoy: FechaParcial };

type Fechas = Pick<Persona, "nacimiento" | "defuncion">;

type Regla<Motivo> = { readonly motivo: Motivo; readonly ocurre: (pareja: ParejaDeFicha) => boolean };

const anterior = (una: FechaParcial | null, otra: FechaParcial | null) => Boolean(una && otra && esSeguroAnterior(una, otra));

/** Las parejas vienen en el orden de la lista: dentro de cada una, las reglas en el suyo. */
function primerMotivo<Motivo>(parejas: readonly ParejaDeFicha[], reglas: readonly Regla<Motivo>[]) {
  return parejas
    .flatMap((vista) => reglas.map(({ motivo, ocurre }) => ({ motivo, ocurre: ocurre(vista), persona: vista.persona })))
    .find(({ ocurre }) => ocurre);
}

/** RF-45: antes no haber coincidido en vida (RF-38) que las fechas de la relación (RF-19), y el inicio que el fin. */
function motivoDeNacimiento(parejas: readonly ParejaDeFicha[], fecha: FechaParcial | null) {
  return (
    primerMotivo(parejas, [{ motivo: "tras_morir_pareja" as const, ocurre: ({ persona }) => anterior(persona.defuncion, fecha) }]) ??
    primerMotivo(parejas, [
      { motivo: "tras_inicio" as const, ocurre: ({ pareja }) => anterior(pareja.inicio, fecha) },
      { motivo: "tras_fin" as const, ocurre: ({ pareja }) => anterior(pareja.fin, fecha) },
    ])
  );
}

function motivoDeDefuncion(parejas: readonly ParejaDeFicha[], fecha: FechaParcial | null) {
  return (
    primerMotivo(parejas, [{ motivo: "antes_de_nacer_pareja" as const, ocurre: ({ persona }) => anterior(fecha, persona.nacimiento) }]) ??
    primerMotivo(parejas, [
      { motivo: "antes_del_inicio" as const, ocurre: ({ pareja }) => anterior(fecha, pareja.inicio) },
      { motivo: "antes_del_fin" as const, ocurre: ({ pareja }) => anterior(fecha, pareja.fin) },
    ])
  );
}

/** El motivo de cada fecha de la ficha que no encaja con sus parejas, y a quién se refiere. */
export function encajeConParejas(arbol: ArbolConParejas, id: PersonaId, { nacimiento, defuncion }: Fechas) {
  const parejas = parejasDe(arbol, id);
  const deNacimiento = motivoDeNacimiento(parejas, nacimiento);
  const deDefuncion = motivoDeDefuncion(parejas, defuncion);
  if (!deNacimiento && !deDefuncion) return undefined;
  return {
    errores: sinVacios({ nacimiento: deNacimiento?.motivo, defuncion: deDefuncion?.motivo }),
    nombradas: { nacimiento: deNacimiento?.persona, defuncion: deDefuncion?.persona },
  };
}

function nombrar({ nacimiento, defuncion }: { nacimiento?: Persona; defuncion?: Persona }) {
  return sinVacios({ nacimiento: nacimiento && soloNombre(nacimiento), defuncion: defuncion && soloNombre(defuncion) });
}

export function editarFicha(arbol: ArbolConParejas, id: PersonaId | null, { entrada, hoy }: Edicion): Cambio<ResultadoEdicion> {
  // Una ficha que no está va antes que las reglas de los datos (RF-42 de la spec 002)
  if (!id || !arbol.personas.some((persona) => persona.id === id)) {
    return { arbol, resultado: { ok: false, motivo: "ficha_no_disponible" } };
  }
  const validacion = validarPersona(entrada, hoy);
  const vinculo = primerVinculoIncompatible(arbol, id, nacimientoValido(entrada, hoy));
  const previos = validacion.ok ? {} : validacion.errores;
  // Cada fecha solo se compara con las parejas si no tiene antes otro motivo (RF-45)
  const encaje = encajeConParejas(arbol, id, {
    nacimiento: vinculo ? null : nacimientoValido(entrada, hoy),
    defuncion: previos.defuncion ? null : leerFecha(entrada.defuncion.trim(), hoy).fecha,
  });
  if (validacion.ok && !vinculo && !encaje) return editarPersona(arbol, { id, ...validacion.datos });
  const errores = { ...previos, ...encaje?.errores };
  const detalles = { ...(vinculo && { vinculo }), ...(encaje && { nombrados: nombrar(encaje.nombradas) }) };
  return { arbol, resultado: { ok: false, motivo: "datos_no_validos", errores, ...detalles } };
}
