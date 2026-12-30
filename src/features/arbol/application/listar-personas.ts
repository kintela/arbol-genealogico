import type { ArbolId } from "../domain/arbol-id";
import { ordenarPersonas } from "../domain/orden";
import { abrirArbol } from "./aplicar";
import type { ArbolRepository } from "./ports/arbol-repository";

export const listarPersonas = (repo: ArbolRepository) => async (arbolId: ArbolId | null) => {
  const apertura = await abrirArbol(repo, arbolId);
  if (!apertura.ok) return apertura;
  const { nombre, rol, arbol } = apertura.abierto;
  return { ok: true, nombre, rol, personas: ordenarPersonas(arbol.personas) } as const;
};
