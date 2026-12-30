import { esUuid } from "@/shared/utils/uuid";

/** Un string marcado: impide pasar otro id, o un texto sin comprobar, donde se espera el de un árbol. */
export type ArbolId = string & { readonly __arbolId: unique symbol };

function esArbolId(texto: string): texto is ArbolId {
  return esUuid(texto);
}

/** El id en minúsculas, o `null` si no es un UUID. */
export function leerArbolId(texto: string): ArbolId | null {
  const id = texto.toLowerCase();
  return esArbolId(id) ? id : null;
}
