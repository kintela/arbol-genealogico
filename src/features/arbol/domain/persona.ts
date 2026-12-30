import { contarCaracteres } from "@/shared/utils/texto";
import { esFechaParcial, esSeguroAnterior, type FechaParcial } from "./fecha-parcial";
import type { PersonaId } from "./persona-id";

/**
 * lo que llega del formulario, todo string sin validar.
 */
export type EntradaPersona = {
  readonly nombre: string;
  readonly apellidos: string;
  readonly nacimiento: string;
  readonly defuncion: string;
};

const MAX_CARACTERES = 100;

/**
 * la persona ya válida.
 */
export type Persona = {
  readonly id: PersonaId;
  readonly nombre: string;
  readonly apellidos: string;
  readonly nacimiento: FechaParcial | null;
  readonly defuncion: FechaParcial | null;
};

/**
 * una Persona sin id (Omit). Es lo que devuelve la validación: el id lo genera composition.ts.
 */
type DatosPersona = Omit<Persona, "id">;

export type ErroresPersona = {
  readonly nombre?: "obligatorio" | "demasiado_largo";
  readonly apellidos?: "demasiado_largo";
  readonly nacimiento?: ErrorFecha;
  readonly defuncion?: ErrorFecha | "anterior_al_nacimiento";
};

type ErrorFecha = "no_valida" | "futura";

export type ResultadoValidacion =
  | { readonly ok: true; readonly datos: DatosPersona }
  | { readonly ok: false; readonly errores: ErroresPersona };

function errorDeNombre(nombre: string): ErroresPersona["nombre"] {
  if (!nombre) return "obligatorio";
  return contarCaracteres(nombre) > MAX_CARACTERES ? "demasiado_largo" : undefined;
}

function errorDeApellidos(apellidos: string): ErroresPersona["apellidos"] {
  return contarCaracteres(apellidos) > MAX_CARACTERES ? "demasiado_largo" : undefined;
}

function leerFecha(texto: string, hoy: FechaParcial): { fecha: FechaParcial | null; error?: ErrorFecha } {
  if (!texto) return { fecha: null };
  if (!esFechaParcial(texto)) return { fecha: null, error: "no_valida" };
  return esSeguroAnterior(hoy, texto) ? { fecha: texto, error: "futura" } : { fecha: texto };
}

export function nacimientoValido(entrada: EntradaPersona, hoy: FechaParcial): FechaParcial | null {
  const { fecha, error } = leerFecha(entrada.nacimiento.trim(), hoy);
  return error ? null : fecha;
}

function errorDeDefuncion(
  nacimiento: FechaParcial | null,
  defuncion: FechaParcial | null,
): "anterior_al_nacimiento" | undefined {
  const esAnterior = nacimiento && defuncion && esSeguroAnterior(defuncion, nacimiento);
  return esAnterior ? "anterior_al_nacimiento" : undefined;
}

function sinVacios(errores: { readonly [campo in keyof ErroresPersona]: ErroresPersona[campo] | undefined }): ErroresPersona {
  return Object.fromEntries(Object.entries(errores).filter(([, motivo]) => motivo));
}

export function validarPersona(entrada: EntradaPersona, hoy: FechaParcial): ResultadoValidacion {
  const nombre = entrada.nombre.trim();
  const apellidos = entrada.apellidos.trim();
  const nacimiento = leerFecha(entrada.nacimiento.trim(), hoy);
  const defuncion = leerFecha(entrada.defuncion.trim(), hoy);
  const errores = sinVacios({
    nombre: errorDeNombre(nombre),
    apellidos: errorDeApellidos(apellidos),
    nacimiento: nacimiento.error,
    defuncion: defuncion.error ?? errorDeDefuncion(nacimiento.fecha, defuncion.fecha),
  });

  if (Object.keys(errores).length > 0) return { ok: false, errores };
  return { ok: true, datos: { nombre, apellidos, nacimiento: nacimiento.fecha, defuncion: defuncion.fecha } };
}
