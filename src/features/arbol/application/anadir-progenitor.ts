import { puedeEditarFichas } from "../domain/acceso";
import type { Arbol, Cambio, FiliacionPedida, Resultado } from "../domain/arbol";
import type { ArbolId } from "../domain/arbol-id";
import { anadirProgenitor as anadirEnArbol, type MotivoRechazo } from "../domain/filiacion";
import { aplicar, type Puertos } from "./aplicar";

export type MotivoAlta = MotivoRechazo | "progenitor_no_disponible";

/** Distingue cuál de las dos fichas falta, para poder nombrar al progenitor elegido (RF-17). */
function anadirSobre(arbol: Arbol, { hijoId, progenitorId }: FiliacionPedida): Cambio<Resultado<MotivoAlta>> {
  const hijo = arbol.personas.find((persona) => persona.id === hijoId);
  if (!hijo) return { arbol, resultado: { ok: false, motivo: "ficha_no_disponible" } };
  const sinProgenitor = { arbol, resultado: { ok: false, motivo: "progenitor_no_disponible" } } as const;
  if (!progenitorId) return sinProgenitor;
  const cambio = anadirEnArbol(arbol, { hijoId: hijo.id, progenitorId });
  const { resultado } = cambio;
  return !resultado.ok && resultado.motivo === "ficha_no_disponible" ? sinProgenitor : cambio;
}

export const anadirProgenitor = (puertos: Puertos) => (arbolId: ArbolId | null, filiacion: FiliacionPedida) =>
  aplicar<"anadir_filiacion", Resultado<MotivoAlta>>(puertos, {
    arbolId,
    puede: puedeEditarFichas,
    decidir: ({ arbol }) => {
      const { resultado, arbol: nuevo } = anadirSobre(arbol, filiacion);
      if (!resultado.ok) return { resultado };
      // El vínculo recién añadido va el último
      return { resultado, escritura: { tipo: "anadir_filiacion", dato: nuevo.filiaciones.at(-1)! } };
    },
    rechazado: ({ motivo }) => ({ ok: false, motivo }),
  });
