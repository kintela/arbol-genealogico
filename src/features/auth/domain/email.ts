/** Algo, una arroba y un dominio con punto, sin espacios. Que exista lo demuestra el correo, no esta regla. */
const FORMATO = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

/** Un string marcado: la etiqueta solo existe para TypeScript e impide pasar un email sin validar. */
export type Email = string & { readonly __email: unique symbol };

export type ResultadoEmail =
  | { readonly ok: true; readonly email: Email }
  | { readonly ok: false; readonly motivo: "falta" | "no_valido" };

function esEmail(texto: string): texto is Email {
  return FORMATO.test(texto);
}

/** El email normalizado, que es el que identifica la cuenta, o por qué no sirve (RF-2). */
export function validarEmail(texto: string): ResultadoEmail {
  const email = texto.trim().toLowerCase();
  if (!email) return { ok: false, motivo: "falta" };
  return esEmail(email) ? { ok: true, email } : { ok: false, motivo: "no_valido" };
}
