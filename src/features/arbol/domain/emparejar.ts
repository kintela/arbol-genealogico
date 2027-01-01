// Qué se guarda al emparejar a dos personas o al cambiar su pareja, o por qué no. El orden de los motivos es el de RF-33.
import { esSeguroAnterior, type FechaParcial } from "./fecha-parcial";
import { ascendientesDe } from "./filiacion";
import { validarPareja, type ArbolConParejas, type EntradaPareja, type ErroresPareja, type NombradosPareja, type Pareja } from "./pareja";
import type { ParejaId } from "./pareja-id";
import type { Persona } from "./persona";
import type { PersonaId } from "./persona-id";

/** `null` es un id mal formado, que no es el de nadie. */
export type Pedido = {
  /** La persona de la ficha abierta. */
  readonly personaId: PersonaId | null;
  /** Sin definir: no se ha elegido a nadie. */
  readonly elegidaId: PersonaId | null | undefined;
  readonly entrada: EntradaPareja;
};

export type CambioPedido = {
  /** La persona de la ficha abierta. */
  readonly personaId: PersonaId | null;
  readonly parejaId: ParejaId | null;
  readonly entrada: EntradaPareja;
};

export type Retirada = {
  /** La persona de la ficha abierta. */
  readonly personaId: PersonaId | null;
  readonly parejaId: ParejaId | null;
  /** La otra persona: distingue una pareja quitada de otra creada después entre las mismas (plan 004, P11). */
  readonly otraId: PersonaId | null;
};

/** Sin `datos` no hay nada que borrar: la pareja ya no estaba. */
export type ResultadoRetirada =
  | { readonly ok: true; readonly datos?: Pick<Pareja, "id"> }
  | { readonly ok: false; readonly motivo: "ficha_no_disponible" | "pareja_no_disponible" };

export type ResultadoAlta =
  | { readonly ok: true; readonly datos: Omit<Pareja, "id"> }
  | {
      readonly ok: false;
      readonly motivo:
        | "ficha_no_disponible" | "persona_no_disponible" | "uno_mismo" | "pareja_repetida" | "parentesco" | "no_coincidieron";
    }
  | {
      readonly ok: false;
      readonly motivo: "datos_no_validos";
      readonly errores: ErroresPareja;
      readonly nombrados?: NombradosPareja;
    };

export type ResultadoCambio =
  | { readonly ok: true; readonly datos: Pick<Pareja, "id" | "tipo" | "inicio" | "fin"> }
  | { readonly ok: false; readonly motivo: "ficha_no_disponible" | "pareja_no_disponible" }
  | {
      readonly ok: false;
      readonly motivo: "datos_no_validos";
      readonly errores: ErroresPareja;
      readonly nombrados?: NombradosPareja;
    };

/** La pareja no tiene orden: (A, B) y (B, A) son la misma (RF-11). */
function sonDe({ personaAId, personaBId }: Pareja, una: PersonaId, otra: PersonaId): boolean {
  return (personaAId === una && personaBId === otra) || (personaAId === otra && personaBId === una);
}

/** Si una es ascendiente de la otra (RF-13). */
function sonParientesEnLinea(arbol: ArbolConParejas, una: PersonaId, otra: PersonaId): boolean {
  return ascendientesDe(arbol, una).has(otra) || ascendientesDe(arbol, otra).has(una);
}

/** Si es seguro que la primera murió antes de que naciera la segunda. */
function murioAntesDeNacer(primera: Persona, segunda: Persona): boolean {
  return Boolean(primera.defuncion && segunda.nacimiento && esSeguroAnterior(primera.defuncion, segunda.nacimiento));
}

/** RF-37. */
function noCoincidieronEnVida(personas: readonly Persona[]): boolean {
  return personas.some((una) => personas.some((otra) => murioAntesDeNacer(una, otra)));
}

/** Sin nadie elegido no hay fichas con las que comparar (RF-46). */
function sinElegida(entrada: EntradaPareja, hoy: FechaParcial): ResultadoAlta {
  const validacion = validarPareja(entrada, [], hoy);
  const errores = validacion.ok ? {} : validacion.errores;
  return { ok: false, motivo: "datos_no_validos", errores: { persona: "sin_elegir", ...errores } };
}

export function anadirPareja(arbol: ArbolConParejas, { personaId, elegidaId, entrada }: Pedido, hoy: FechaParcial): ResultadoAlta {
  const abierta = arbol.personas.find(({ id }) => id === personaId);
  if (!abierta) return { ok: false, motivo: "ficha_no_disponible" };
  if (elegidaId === undefined) return sinElegida(entrada, hoy);
  const elegida = arbol.personas.find(({ id }) => id === elegidaId);
  if (!elegida) return { ok: false, motivo: "persona_no_disponible" };
  if (abierta === elegida) return { ok: false, motivo: "uno_mismo" };
  if (arbol.parejas.some((pareja) => sonDe(pareja, abierta.id, elegida.id))) return { ok: false, motivo: "pareja_repetida" };
  if (sonParientesEnLinea(arbol, abierta.id, elegida.id)) return { ok: false, motivo: "parentesco" };
  // En el orden del árbol, que es el de alta: decide a quién se nombra si la lista no distingue a las dos
  const dos = arbol.personas.filter((persona) => persona === abierta || persona === elegida);
  if (noCoincidieronEnVida(dos)) return { ok: false, motivo: "no_coincidieron" };
  const validacion = validarPareja(entrada, dos, hoy);
  if (!validacion.ok) return { ...validacion, motivo: "datos_no_validos" };
  return { ok: true, datos: { personaAId: abierta.id, personaBId: elegida.id, ...validacion.datos } };
}

export function cambiarPareja(arbol: ArbolConParejas, { personaId, parejaId, entrada }: CambioPedido, hoy: FechaParcial): ResultadoCambio {
  if (!arbol.personas.some(({ id }) => id === personaId)) return { ok: false, motivo: "ficha_no_disponible" };
  // Primero, que la pareja siga existiendo: es el único motivo que se muestra (RF-33)
  const pareja = arbol.parejas.find(({ id }) => id === parejaId);
  if (!pareja) return { ok: false, motivo: "pareja_no_disponible" };
  const dos = arbol.personas.filter(({ id }) => id === pareja.personaAId || id === pareja.personaBId);
  const validacion = validarPareja(entrada, dos, hoy);
  if (!validacion.ok) return { ...validacion, motivo: "datos_no_validos" };
  return { ok: true, datos: { id: pareja.id, ...validacion.datos } };
}

export function quitarPareja(arbol: ArbolConParejas, { personaId, parejaId, otraId }: Retirada): ResultadoRetirada {
  if (!arbol.personas.some(({ id }) => id === personaId)) return { ok: false, motivo: "ficha_no_disponible" };
  const pareja = arbol.parejas.find(({ id }) => id === parejaId);
  if (pareja) return { ok: true, datos: { id: pareja.id } };
  const otraVez = arbol.parejas.some((actual) => sonDe(actual, personaId!, otraId!));
  return otraVez ? { ok: false, motivo: "pareja_no_disponible" } : { ok: true };
}
