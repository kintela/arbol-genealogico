import { componerFicha, type Ficha } from "../domain/ficha";
import type { ArbolRepository } from "./ports/arbol-repository";

export const verFicha =
  (repo: ArbolRepository) =>
  async (id: string): Promise<Ficha | null> =>
    componerFicha(await repo.leer(), id);
