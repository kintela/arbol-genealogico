import { puedeEditarFichas } from "../domain/acceso";
import type { ArbolId } from "../domain/arbol-id";
import { cambiarPareja as cambiarEnArbol, type CambioPedido, type ResultadoCambio } from "../domain/emparejar";
import type { FechaParcial } from "../domain/fecha-parcial";
import { aplicar, type Puertos } from "./aplicar";
import { camposRechazados } from "./campos-rechazados";

export type ResultadoDeCambio = { readonly ok: true } | Extract<ResultadoCambio, { ok: false }>;

export const cambiarPareja = (puertos: Puertos) => (arbolId: ArbolId | null, pedido: CambioPedido, hoy: FechaParcial) =>
  aplicar<"cambiar_pareja", ResultadoDeCambio>(puertos, {
    arbolId,
    puede: puedeEditarFichas,
    decidir: ({ arbol }) => {
      const resultado = cambiarEnArbol(arbol, pedido, hoy);
      if (!resultado.ok) return { resultado };
      return { resultado: { ok: true }, escritura: { tipo: "cambiar_pareja", dato: resultado.datos } };
    },
    rechazado: (rechazo, { arbol }) =>
      rechazo.motivo === "datos_no_validos" ? camposRechazados(rechazo, arbol) : { ok: false, motivo: rechazo.motivo },
  });
