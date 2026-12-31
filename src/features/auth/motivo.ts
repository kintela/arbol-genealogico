type ErrorDeSupabase = { code?: string; name?: string };

/**
 * Lo que se reporta de un fallo de Supabase: su código y, si no lo trae (p. ej. una clave que no vale),
 * el nombre y el estado HTTP. Nunca el mensaje, que puede llevar el email.
 */
export function motivoDe({ code, name }: ErrorDeSupabase, estado?: number): string {
  if (code) return code;
  return [name, estado ? `HTTP ${estado}` : ""].filter(Boolean).join(" ") || "sin motivo";
}
