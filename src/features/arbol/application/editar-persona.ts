import { puedeEditarFichas } from "../domain/acceso";
import type { Arbol } from "../domain/arbol";
import type { ArbolId } from "../domain/arbol-id";
import { editarFicha, type ResultadoEdicion } from "../domain/edicion";
import type { FechaParcial } from "../domain/fecha-parcial";
import { vinculoNombrado } from "../domain/filiacion";
import type { EntradaPersona } from "../domain/persona";
import type { PersonaId } from "../domain/persona-id";
import { aplicar, type Puertos } from "./aplicar";
import type { Rechazos } from "./ports/arbol-repository";

type Edicion = { readonly id: PersonaId | null; readonly entrada: EntradaPersona; readonly hoy: FechaParcial };

function rechazoDeEdicion(rechazo: Rechazos["editar_persona"], arbol: Arbol): ResultadoEdicion {
  if (rechazo.motivo !== "edad_minima") return { ok: false, ...rechazo };
  return { ok: false, motivo: "datos_no_validos", errores: {}, vinculo: vinculoNombrado(arbol, rechazo.vinculo) };
}

export const editarPersona = (puertos: Puertos) => (arbolId: ArbolId | null, { id, entrada, hoy }: Edicion) =>
  aplicar<"editar_persona", ResultadoEdicion>(puertos, {
    arbolId,
    puede: puedeEditarFichas,
    decidir: ({ arbol }) => {
      const { resultado, arbol: nuevo } = editarFicha(arbol, id, { entrada, hoy });
      if (!resultado.ok) return { resultado };
      return { resultado, escritura: { tipo: "editar_persona", dato: nuevo.personas.find((persona) => persona.id === id)! } };
    },
    rechazado: (rechazo, { arbol }) => rechazoDeEdicion(rechazo, arbol),
  });
