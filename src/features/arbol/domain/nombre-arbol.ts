import { contarCaracteres } from "@/shared/utils/texto";

const MAX_CARACTERES = 100;

/** Un string marcado: recortado y con una longitud válida. */
export type NombreArbol = string & { readonly __nombreArbol: unique symbol };

export type ErrorNombreArbol = "obligatorio" | "demasiado_largo";

export type ResultadoNombreArbol =
  | { readonly ok: true; readonly nombre: NombreArbol }
  | { readonly ok: false; readonly error: ErrorNombreArbol };

function errorDe(nombre: string): ErrorNombreArbol | undefined {
  if (!nombre) return "obligatorio";
  return contarCaracteres(nombre) > MAX_CARACTERES ? "demasiado_largo" : undefined;
}

function esNombreArbol(nombre: string): nombre is NombreArbol {
  return errorDe(nombre) === undefined;
}

export function validarNombreArbol(texto: string): ResultadoNombreArbol {
  const nombre = texto.trim();
  return esNombreArbol(nombre) ? { ok: true, nombre } : { ok: false, error: errorDe(nombre)! };
}
