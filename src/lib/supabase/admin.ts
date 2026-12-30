import { createClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import type { Database } from "./database.types";

/**
 * Cliente con la clave secreta, solo para Auth y las funciones reservadas (plan 002, A1).
 * Sin cookies ni sesión guardada: nunca actúa como el usuario. Envía la IP del visitante para que
 * Auth cuente los intentos por persona y no por servidor; solo la acepta con esta clave.
 */
export async function createAdminClient() {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim();
  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: ip ? { "Sb-Forwarded-For": ip } : undefined },
  });
}
