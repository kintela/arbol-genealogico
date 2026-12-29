import type { Filiacion } from "../domain/arbol";
import { quitarProgenitor as quitarEnArbol } from "../domain/filiacion";
import type { ArbolRepository } from "./ports/arbol-repository";

export const quitarProgenitor = (repo: ArbolRepository) => async (filiacion: Filiacion) =>
  repo.actualizar((arbol) => quitarEnArbol(arbol, filiacion));
