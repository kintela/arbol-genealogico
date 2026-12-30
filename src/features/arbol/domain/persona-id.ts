import { esUuid } from "@/shared/utils/uuid";

/** Un string marcado: impide pasar otro id, o un texto sin comprobar, donde se espera el de una persona. */
export type PersonaId = string & { readonly __personaId: unique symbol };

function esPersonaId(texto: string): texto is PersonaId {
  return esUuid(texto);
}

/** El id en minúsculas, que es como lo devuelve Postgres, o `null` si no es un UUID. */
export function leerPersonaId(texto: string): PersonaId | null {
  const id = texto.toLowerCase();
  return esPersonaId(id) ? id : null;
}
