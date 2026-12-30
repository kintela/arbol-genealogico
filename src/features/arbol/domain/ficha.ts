import type { Arbol } from "./arbol";
import { MAX_PROGENITORES, progenitoresDe } from "./filiacion";
import { ordenarPersonas } from "./orden";
import type { Persona } from "./persona";
import type { PersonaId } from "./persona-id";

/**
 * Reúne todo lo que la pantalla necesita para mostrar a una persona. 
 * 
 * No cambia nada, solo consulta el árbol y prepara los datos.
 */
export type Ficha = {
  readonly persona: Persona;
  readonly progenitores: readonly Persona[];
  readonly candidatos: readonly Persona[];
  readonly puedeAnadirProgenitor: boolean;
};

export function componerFicha(arbol: Arbol, id: PersonaId | null): Ficha | null {
  const persona = arbol.personas.find((actual) => actual.id === id);
  if (!persona) return null;
  const progenitores = progenitoresDe(arbol, persona.id);
  const candidatos = ordenarPersonas(arbol.personas.filter((otra) => otra !== persona && !progenitores.includes(otra)));
  const puedeAnadirProgenitor = progenitores.length < MAX_PROGENITORES;
  return { persona, progenitores, candidatos, puedeAnadirProgenitor };
}
