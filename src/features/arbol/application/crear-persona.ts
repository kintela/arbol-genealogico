import { puedeEditarFichas } from "../domain/acceso";
import { anadirPersona } from "../domain/arbol";
import type { ArbolId } from "../domain/arbol-id";
import type { FechaParcial } from "../domain/fecha-parcial";
import { validarPersona, type EntradaPersona, type ErroresPersona } from "../domain/persona";
import type { PersonaId } from "../domain/persona-id";
import { aplicar, type Puertos } from "./aplicar";

export type ResultadoAlta =
  | { readonly ok: true; readonly id: PersonaId; readonly primera: boolean }
  | { readonly ok: false; readonly motivo: "datos_no_validos"; readonly errores: ErroresPersona }
  | { readonly ok: false; readonly motivo: "limite_de_fichas" };

type Alta = { readonly id: PersonaId; readonly hoy: FechaParcial };

export const crearPersona = (puertos: Puertos) => (arbolId: ArbolId | null, entrada: EntradaPersona, { id, hoy }: Alta) =>
  aplicar<"crear_persona", ResultadoAlta>(puertos, {
    arbolId,
    puede: puedeEditarFichas,
    decidir: ({ arbol }) => {
      const validacion = validarPersona(entrada, hoy);
      if (!validacion.ok) return { resultado: { ok: false, motivo: "datos_no_validos", errores: validacion.errores } };
      const persona = { id, ...validacion.datos };
      const { resultado } = anadirPersona(arbol, persona);
      if (!resultado.ok) return { resultado };
      const primera = arbol.personas.length === 0;
      return { resultado: { ok: true, id, primera }, escritura: { tipo: "crear_persona", dato: persona } };
    },
    rechazado: (rechazo) => ({ ok: false, ...rechazo }),
  });
