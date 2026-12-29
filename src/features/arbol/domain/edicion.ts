import { editarPersona, type Arbol, type Cambio, type Resultado } from "./arbol";
import type { FechaParcial } from "./fecha-parcial";
import { primerVinculoIncompatible } from "./filiacion";
import { nacimientoValido, validarPersona, type EntradaPersona, type ErroresPersona } from "./persona";

export type ResultadoEdicion =
  | Resultado<"ficha_no_disponible">
  | { readonly ok: false; readonly motivo: "datos_no_validos"; readonly errores: ErroresPersona;
      readonly vinculo?: NonNullable<ReturnType<typeof primerVinculoIncompatible>>;
    };

type Edicion = { readonly entrada: EntradaPersona; readonly hoy: FechaParcial };

export function editarFicha(arbol: Arbol, id: string, { entrada, hoy }: Edicion): Cambio<ResultadoEdicion> {
  const validacion = validarPersona(entrada, hoy);
  const vinculo = primerVinculoIncompatible(arbol, id, nacimientoValido(entrada, hoy));
  if (validacion.ok && !vinculo) return editarPersona(arbol, { id, ...validacion.datos });
  const errores = validacion.ok ? {} : validacion.errores;
  return { arbol, resultado: { ok: false, motivo: "datos_no_validos", errores, ...(vinculo && { vinculo }) } };
}
