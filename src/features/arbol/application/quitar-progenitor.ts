import { puedeEditarFichas } from "../domain/acceso";
import type { FiliacionPedida, Resultado } from "../domain/arbol";
import type { ArbolId } from "../domain/arbol-id";
import { quitarProgenitor as quitarEnArbol } from "../domain/filiacion";
import { aplicar, type Puertos } from "./aplicar";

export const quitarProgenitor = (puertos: Puertos) => (arbolId: ArbolId | null, filiacion: FiliacionPedida) =>
  aplicar<"quitar_filiacion", Resultado<"ficha_no_disponible">>(puertos, {
    arbolId,
    puede: puedeEditarFichas,
    decidir: ({ arbol }) => {
      const { resultado, arbol: nuevo } = quitarEnArbol(arbol, filiacion);
      // Si el vínculo ya no estaba, no hay nada que guardar
      const quitado = arbol.filiaciones.find((actual) => !nuevo.filiaciones.includes(actual));
      return quitado ? { resultado, escritura: { tipo: "quitar_filiacion", dato: quitado } } : { resultado };
    },
    rechazado: (rechazo) => ({ ok: false, ...rechazo }),
  });
