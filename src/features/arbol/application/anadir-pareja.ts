import { puedeEditarFichas } from "../domain/acceso";
import { anadirPareja as anadirEnArbol, type Pedido, type ResultadoAlta } from "../domain/emparejar";
import type { FechaParcial } from "../domain/fecha-parcial";
import type { ArbolId } from "../domain/arbol-id";
import type { ArbolConParejas } from "../domain/pareja";
import { aplicar, type Puertos } from "./aplicar";
import { camposRechazados } from "./campos-rechazados";
import type { Rechazos } from "./ports/arbol-repository";

export type ResultadoDeAlta = { readonly ok: true } | Extract<ResultadoAlta, { ok: false }>;

function rechazoDeAlta(rechazo: Rechazos["anadir_pareja"], arbol: ArbolConParejas): ResultadoDeAlta {
  if (rechazo.motivo !== "datos_no_validos") return { ok: false, motivo: rechazo.motivo };
  return camposRechazados(rechazo, arbol);
}

export const anadirPareja = (puertos: Puertos) => (arbolId: ArbolId | null, pedido: Pedido, hoy: FechaParcial) =>
  aplicar<"anadir_pareja", ResultadoDeAlta>(puertos, {
    arbolId,
    puede: puedeEditarFichas,
    decidir: ({ arbol }) => {
      const resultado = anadirEnArbol(arbol, pedido, hoy);
      if (!resultado.ok) return { resultado };
      return { resultado: { ok: true }, escritura: { tipo: "anadir_pareja", dato: resultado.datos } };
    },
    rechazado: (rechazo, { arbol }) => rechazoDeAlta(rechazo, arbol),
  });
