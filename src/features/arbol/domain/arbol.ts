import type { Persona } from "./persona";
import type { PersonaId } from "./persona-id";

export type Filiacion = { readonly hijoId: PersonaId; readonly progenitorId: PersonaId };

/** Los ids que llegan de fuera: `null` es un id mal formado, que no es el de nadie. */
export type FiliacionPedida = { readonly [campo in keyof Filiacion]: PersonaId | null };

export type Arbol = { readonly personas: readonly Persona[]; readonly filiaciones: readonly Filiacion[] };

export type Cambio<T> = { readonly arbol: Arbol; readonly resultado: T };

export type Resultado<Motivo> = { readonly ok: true } | { readonly ok: false; readonly motivo: Motivo };

export const MAX_PERSONAS = 500;

export const ARBOL_VACIO: Arbol = { personas: [], filiaciones: [] };

export function anadirPersona(arbol: Arbol, persona: Persona): Cambio<Resultado<"limite_de_fichas">> {
  if (arbol.personas.length >= MAX_PERSONAS) return { arbol, resultado: { ok: false, motivo: "limite_de_fichas" } };
  return { arbol: { ...arbol, personas: [...arbol.personas, persona] }, resultado: { ok: true } };
}

/**recibe un árbol y una persona ya modificada, y devuelve un árbol nuevo en el que esa persona sustituye a la que tenía su mismo id */
export function editarPersona(arbol: Arbol, persona: Persona): Cambio<Resultado<"ficha_no_disponible">> {
  const existe = arbol.personas.some((actual) => actual.id === persona.id);
  if (!existe) return { arbol, resultado: { ok: false, motivo: "ficha_no_disponible" } };
  const personas = arbol.personas.map((actual) => (actual.id === persona.id ? persona : actual));
  return { arbol: { ...arbol, personas }, resultado: { ok: true } };
}
