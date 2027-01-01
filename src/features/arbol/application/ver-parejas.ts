import type { ArbolId } from "../domain/arbol-id";
import { candidatosAPareja, parejasDe } from "../domain/parejas-de-ficha";
import type { PersonaId } from "../domain/persona-id";
import { abrirArbolConParejas } from "./aplicar";
import type { ArbolRepository } from "./ports/arbol-repository";

export const verParejas = (repo: ArbolRepository) => async (arbolId: ArbolId | null, id: PersonaId | null) => {
  const apertura = await abrirArbolConParejas(repo, arbolId);
  if (!apertura.ok) return apertura;
  const { rol, arbol } = apertura.abierto;
  const persona = arbol.personas.find((actual) => actual.id === id);
  if (!persona) return { ok: true, rol, ficha: null } as const;
  const ficha = { persona, parejas: parejasDe(arbol, persona.id), candidatos: candidatosAPareja(arbol, persona.id) };
  return { ok: true, rol, ficha } as const;
};
