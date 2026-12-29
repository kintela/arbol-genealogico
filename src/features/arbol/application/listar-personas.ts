import { ordenarPersonas } from "../domain/orden";
import type { Persona } from "../domain/persona";
import type { ArbolRepository } from "./ports/arbol-repository";

export const listarPersonas = (repo: ArbolRepository) => async (): Promise<readonly Persona[]> =>
  ordenarPersonas((await repo.leer()).personas);
