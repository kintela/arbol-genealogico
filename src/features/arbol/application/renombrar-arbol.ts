import { puedeRenombrar } from "../domain/acceso";
import type { ArbolId } from "../domain/arbol-id";
import { validarNombreArbol, type ErrorNombreArbol } from "../domain/nombre-arbol";
import { aplicar, type Puertos } from "./aplicar";

export type ResultadoCambioDeNombre =
  | { readonly ok: true }
  | { readonly ok: false; readonly motivo: "datos_no_validos"; readonly errores: { readonly nombre: ErrorNombreArbol } };

export const renombrarArbol = (puertos: Puertos) => (arbolId: ArbolId | null, texto: string) =>
  aplicar<"renombrar", ResultadoCambioDeNombre>(puertos, {
    arbolId,
    puede: puedeRenombrar,
    decidir: () => {
      const validacion = validarNombreArbol(texto);
      if (!validacion.ok) return { resultado: { ok: false, motivo: "datos_no_validos", errores: { nombre: validacion.error } } };
      return { resultado: { ok: true }, escritura: { tipo: "renombrar", dato: validacion.nombre } };
    },
    rechazado: (rechazo) => ({ ok: false, ...rechazo }),
  });
