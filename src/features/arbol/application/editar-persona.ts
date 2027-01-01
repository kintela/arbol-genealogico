import { puedeEditarFichas } from "../domain/acceso";
import type { ArbolId } from "../domain/arbol-id";
import { editarFicha, type ResultadoEdicion } from "../domain/edicion";
import type { FechaParcial } from "../domain/fecha-parcial";
import { vinculoNombrado } from "../domain/filiacion";
import type { ArbolConParejas } from "../domain/pareja";
import type { EntradaPersona } from "../domain/persona";
import type { PersonaId } from "../domain/persona-id";
import { aplicar, type Puertos } from "./aplicar";
import { camposRechazados } from "./campos-rechazados";
import type { Rechazos } from "./ports/arbol-repository";

type Edicion = { readonly id: PersonaId | null; readonly entrada: EntradaPersona; readonly hoy: FechaParcial };

function rechazoDeEdicion(rechazo: Rechazos["editar_persona"], arbol: ArbolConParejas): ResultadoEdicion {
  if (rechazo.motivo === "datos_no_validos") return camposRechazados(rechazo, arbol);
  if (rechazo.motivo !== "edad_minima") return { ok: false, motivo: rechazo.motivo };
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
