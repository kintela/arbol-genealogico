import { ordenarPersonas } from "./orden";
import type { ArbolConParejas, Pareja } from "./pareja";
import type { Persona } from "./persona";
import type { PersonaId } from "./persona-id";

/** Una pareja vista desde una ficha: `persona` es la otra. */
export type ParejaDeFicha = { readonly persona: Persona; readonly pareja: Pareja };

function laOtra({ personaAId, personaBId }: Pareja, id: PersonaId): PersonaId | null {
  if (personaAId === id) return personaBId;
  return personaBId === id ? personaAId : null;
}

/** Las parejas de una persona, en el orden de la lista (RF-3). */
export function parejasDe({ personas, parejas }: ArbolConParejas, id: PersonaId): readonly ParejaDeFicha[] {
  const porPersona = new Map(parejas.map((pareja) => [laOtra(pareja, id), pareja]));
  const otras = ordenarPersonas(personas.filter((persona) => porPersona.has(persona.id)));
  return otras.map((persona) => ({ persona, pareja: porPersona.get(persona.id)! }));
}

/** A quién se puede ofrecer como pareja: todos menos la propia persona y las que ya lo son (RF-6). */
export function candidatosAPareja({ personas, parejas }: ArbolConParejas, id: PersonaId): readonly Persona[] {
  const suyas = new Set(parejas.map((pareja) => laOtra(pareja, id)));
  return ordenarPersonas(personas.filter((persona) => persona.id !== id && !suyas.has(persona.id)));
}
