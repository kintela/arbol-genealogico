import { editarFicha, type ResultadoEdicion } from "../domain/edicion";
import type { FechaParcial } from "../domain/fecha-parcial";
import type { EntradaPersona } from "../domain/persona";
import type { ArbolRepository } from "./ports/arbol-repository";

export const editarPersona =
  (repo: ArbolRepository) =>
  async (id: string, entrada: EntradaPersona, hoy: FechaParcial): Promise<ResultadoEdicion> =>
    repo.actualizar((arbol) => editarFicha(arbol, id, { entrada, hoy }));
