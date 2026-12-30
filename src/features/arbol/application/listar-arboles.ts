import { contarPropios, ordenarArboles, puedeCrearArbol, type ResumenArbol } from "../domain/arboles";
import type { MisArbolesRepository } from "./ports/mis-arboles-repository";

export type ListaDeArboles =
  | { readonly ok: true; readonly arboles: readonly ResumenArbol[]; readonly puedeCrear: boolean }
  | { readonly ok: false; readonly motivo: "sin_sesion" };

export const listarArboles = (repo: MisArbolesRepository) => async (): Promise<ListaDeArboles> => {
  const estado = await repo.listar();
  if (estado === "sin_sesion") return { ok: false, motivo: "sin_sesion" };
  const { arboles, limite } = estado;
  const puedeCrear = puedeCrearArbol({ propios: contarPropios(arboles), limite });
  return { ok: true, arboles: ordenarArboles(arboles), puedeCrear };
};
