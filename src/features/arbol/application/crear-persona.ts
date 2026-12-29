import { anadirPersona } from "../domain/arbol";
import type { FechaParcial } from "../domain/fecha-parcial";
import { validarPersona, type EntradaPersona, type ErroresPersona } from "../domain/persona";
import type { ArbolRepository } from "./ports/arbol-repository";

export type ResultadoAlta =
  | { readonly ok: true; readonly id: string }
  | { readonly ok: false; readonly motivo: "datos_no_validos"; readonly errores: ErroresPersona }
  | { readonly ok: false; readonly motivo: "limite_de_fichas" };

export const crearPersona =
  (repo: ArbolRepository) =>
  async (entrada: EntradaPersona, { id, hoy }: { readonly id: string; readonly hoy: FechaParcial }): Promise<ResultadoAlta> => {
    const validacion = validarPersona(entrada, hoy);
    if (!validacion.ok) return { ok: false, motivo: "datos_no_validos", errores: validacion.errores };
    const alta = await repo.actualizar((arbol) => anadirPersona(arbol, { id, ...validacion.datos }));
    return alta.ok ? { ok: true, id } : alta;
  };
