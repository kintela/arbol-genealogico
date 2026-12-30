import { type AuthError, isAuthApiError, isAuthSessionMissingError, type SupabaseClient } from "@supabase/supabase-js";
import type { EstadoDeSesion } from "@/shared/utils/rutas";
import { createClient, esFalloAjeno } from "./server";

export type Sesion =
  | { estado: Extract<EstadoDeSesion, "abierta">; usuarioId: string }
  | { estado: Extract<EstadoDeSesion, "cerrada"> }
  | { estado: Extract<EstadoDeSesion, "desconocida">; error: Error };

/** Auth ha contestado que no. Un fallo de red, del servidor o de cupo no dice nada de lo preguntado. */
export function esRechazoDeAuth(error: AuthError): boolean {
  return isAuthApiError(error) && !esFalloAjeno(error.status);
}

export const esSinSesion = (error: AuthError): boolean => isAuthSessionMissingError(error) || esRechazoDeAuth(error);

/** Pregunta a Auth en cada llamada: es lo único que detecta una cuenta borrada o una sesión cerrada. */
export async function leerSesion(cliente: SupabaseClient): Promise<Sesion> {
  const { data, error } = await cliente.auth.getUser();
  if (!error) return { estado: "abierta", usuarioId: data.user.id };
  return esSinSesion(error) ? { estado: "cerrada" } : { estado: "desconocida", error };
}

/** El `id` de quien tiene la sesión, o `null`. Si Auth no responde lanza, para que la sección ofrezca reintentar. */
export async function usuarioActual(): Promise<string | null> {
  const sesion = await leerSesion(await createClient());
  if (sesion.estado === "desconocida") throw sesion.error;
  return sesion.estado === "abierta" ? sesion.usuarioId : null;
}
