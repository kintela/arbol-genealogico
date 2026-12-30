import type { ArbolId } from "../domain/arbol-id";
import { componerFicha } from "../domain/ficha";
import type { PersonaId } from "../domain/persona-id";
import { abrirArbol } from "./aplicar";
import type { ArbolRepository } from "./ports/arbol-repository";

export const verFicha = (repo: ArbolRepository) => async (arbolId: ArbolId | null, id: PersonaId | null) => {
  const apertura = await abrirArbol(repo, arbolId);
  if (!apertura.ok) return apertura;
  const { rol, arbol } = apertura.abierto;
  return { ok: true, rol, ficha: componerFicha(arbol, id) } as const;
};
