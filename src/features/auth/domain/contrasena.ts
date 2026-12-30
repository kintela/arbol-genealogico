import { contarCaracteres } from "@/shared/utils/texto";

const MIN_CARACTERES = 8;
/** El servicio de cuentas mide el máximo en bytes, no en caracteres: «ñ» ocupa 2. */
const MAX_BYTES = 72;

/** Un string marcado: la etiqueta solo existe para TypeScript e impide guardar una contraseña sin validar. */
export type Contrasena = string & { readonly __contrasena: unique symbol };

export type ErrorContrasena =
  | { readonly campo: "contrasena"; readonly motivo: "falta" | "corta" | "larga" }
  | { readonly campo: "repeticion"; readonly motivo: "no_coinciden" };

export type ResultadoContrasena =
  | { readonly ok: true; readonly contrasena: Contrasena }
  | ({ readonly ok: false } & ErrorContrasena);

function motivoDeContrasena(texto: string): "falta" | "corta" | "larga" | undefined {
  if (!texto) return "falta";
  if (contarCaracteres(texto) < MIN_CARACTERES) return "corta";
  return new TextEncoder().encode(texto).length > MAX_BYTES ? "larga" : undefined;
}

function esContrasena(texto: string): texto is Contrasena {
  return motivoDeContrasena(texto) === undefined;
}

/**
 * La contraseña, tal cual se ha escrito, o un solo motivo: la repetición solo se compara si la contraseña
 * es válida (RF-46).
 */
export function validarContrasena(texto: string, repeticion: string): ResultadoContrasena {
  if (!esContrasena(texto)) return { ok: false, campo: "contrasena", motivo: motivoDeContrasena(texto)! };
  if (texto !== repeticion) return { ok: false, campo: "repeticion", motivo: "no_coinciden" };
  return { ok: true, contrasena: texto };
}
