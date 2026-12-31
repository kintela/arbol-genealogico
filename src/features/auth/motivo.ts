type ErrorDeSupabase = { code?: string; name?: string };

/**
 * Lo que se reporta de un fallo de Supabase: su código y, si no lo trae (p. ej. una clave que no vale),
 * el nombre y el estado HTTP. Nunca el mensaje, que puede llevar el email.
 */
export function motivoDe({ code, name }: ErrorDeSupabase, estado?: number): string {
  if (code) return code;
  return [name, estado ? `HTTP ${estado}` : ""].filter(Boolean).join(" ") || "sin motivo";
}

export type ClaseDeFallo = "limite" | "sin_respuesta" | "fallo";

const DEMASIADOS_INTENTOS = 429;
const ERROR_DE_AUTH = 500;

/** Sin estado, con 0 o por encima de 500 contesta la red o un intermediario, no el servicio; un 500 sí es suyo. */
export function claseDeFallo(estado?: number): ClaseDeFallo {
  if (estado === DEMASIADOS_INTENTOS) return "limite";
  return !estado || estado > ERROR_DE_AUTH ? "sin_respuesta" : "fallo";
}
