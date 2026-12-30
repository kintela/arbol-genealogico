import type { SupabaseClient } from "@supabase/supabase-js";
import { leerSesion } from "@/lib/supabase/sesion";

/** Pregunta a Auth. Si no responde lanza: no es lo mismo que no tener sesión (plan 002, 1.4). */
export async function haySesion(cliente: SupabaseClient): Promise<boolean> {
  const sesion = await leerSesion(cliente);
  if (sesion.estado === "desconocida") throw sesion.error;
  return sesion.estado === "abierta";
}
