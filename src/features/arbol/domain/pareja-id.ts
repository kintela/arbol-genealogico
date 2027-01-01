import { esUuid } from "@/shared/utils/uuid";

/** Un string marcado: impide confundir el id de una pareja con el de una persona. */
export type ParejaId = string & { readonly __parejaId: unique symbol };

function esParejaId(texto: string): texto is ParejaId {
  return esUuid(texto);
}

/** El id en minúsculas, que es como lo devuelve Postgres, o `null` si no es un UUID. */
export function leerParejaId(texto: string): ParejaId | null {
  const id = texto.toLowerCase();
  return esParejaId(id) ? id : null;
}
