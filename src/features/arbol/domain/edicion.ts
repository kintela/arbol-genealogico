import { editarPersona, type Arbol, type Cambio, type Resultado } from "./arbol";
import type { FechaParcial } from "./fecha-parcial";
import { primerVinculoIncompatible } from "./filiacion";
import { nacimientoValido, validarPersona, type EntradaPersona, type ErroresPersona } from "./persona";
import type { PersonaId } from "./persona-id";

export type ResultadoEdicion =
  | Resultado<"ficha_no_disponible">
  | { readonly ok: false; readonly motivo: "datos_no_validos"; readonly errores: ErroresPersona;
      readonly vinculo?: NonNullable<ReturnType<typeof primerVinculoIncompatible>>;
    };

type Edicion = { readonly entrada: EntradaPersona; readonly hoy: FechaParcial };

export function editarFicha(arbol: Arbol, id: PersonaId | null, { entrada, hoy }: Edicion): Cambio<ResultadoEdicion> {
  // Una ficha que no está va antes que las reglas de los datos (RF-42 de la spec 002)
  if (!id || !arbol.personas.some((persona) => persona.id === id)) {
    return { arbol, resultado: { ok: false, motivo: "ficha_no_disponible" } };
  }
  const validacion = validarPersona(entrada, hoy);
  const vinculo = primerVinculoIncompatible(arbol, id, nacimientoValido(entrada, hoy));
  if (validacion.ok && !vinculo) return editarPersona(arbol, { id, ...validacion.datos });
  const errores = validacion.ok ? {} : validacion.errores;
  return { arbol, resultado: { ok: false, motivo: "datos_no_validos", errores, ...(vinculo && { vinculo }) } };
}
