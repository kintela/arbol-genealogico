import { puedeEditarFichas } from "../domain/acceso";
import type { ArbolId } from "../domain/arbol-id";
import { quitarPareja as quitarEnArbol, type Retirada, type ResultadoRetirada } from "../domain/emparejar";
import { aplicar, type Puertos } from "./aplicar";

export type ResultadoDeRetirada = { readonly ok: true } | Extract<ResultadoRetirada, { ok: false }>;

export const quitarPareja = (puertos: Puertos) => (arbolId: ArbolId | null, retirada: Retirada) =>
  aplicar<"quitar_pareja", ResultadoDeRetirada>(puertos, {
    arbolId,
    puede: puedeEditarFichas,
    decidir: ({ arbol }) => {
      const resultado = quitarEnArbol(arbol, retirada);
      if (!resultado.ok) return { resultado };
      // Si la pareja ya no estaba, no hay nada que guardar (RF-22)
      if (!resultado.datos) return { resultado: { ok: true } };
      return { resultado: { ok: true }, escritura: { tipo: "quitar_pareja", dato: resultado.datos } };
    },
    rechazado: (rechazo) => ({ ok: false, motivo: rechazo.motivo }),
  });
