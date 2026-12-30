// Clientes y cuentas ficticias contra Supabase LOCAL (claves que exporta scripts/supabase-local-env.sh).
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { codigoDe, correosPara } from "./correo";
import { ejecutarSql } from "./sql";

export const DIRECCION_DEL_ENLACE = "http://127.0.0.1:3000/elegir-contrasena";

function variable(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor) throw new Error(`Falta ${nombre}: lanza los tests con npm run test:integration`);
  return valor;
}

/** Un cliente nuevo no comparte nada con los demás: equivale a otro navegador. */
export function clienteNuevo(clave: "publica" | "secreta" = "publica", peticion?: typeof fetch): SupabaseClient {
  const url = variable("NEXT_PUBLIC_SUPABASE_URL");
  if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url)) throw new Error("Solo contra Supabase local");

  return createClient(url, variable(clave === "publica" ? "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" : "SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: peticion },
  });
}

export function emailNuevo(): string {
  return `prueba-${randomUUID()}@example.com`;
}

export async function pedirEnlace(email: string) {
  return clienteNuevo().auth.signInWithOtp({ email, options: { emailRedirectTo: DIRECCION_DEL_ENLACE } });
}

/** Pide el enlace y devuelve el código del último correo; `numero` es cuántos correos debe haber ya. */
export async function codigoNuevo(email: string, numero = 1): Promise<string> {
  const { error } = await pedirEnlace(email);
  if (error) throw error;

  const correos = await correosPara(email, numero);
  return codigoDe(correos[numero - 1]!);
}

/** Hace como si el último envío a `email` hubiera sido `minutos` antes (admite fracciones), sin esperar. */
export function envejecerEnvio(email: string, minutos: number): void {
  ejecutarSql(
    "update auth.users set " +
      "confirmation_sent_at = confirmation_sent_at - make_interval(secs => :'segundos'), " +
      "recovery_sent_at = recovery_sent_at - make_interval(secs => :'segundos') " +
      "where email = :'email';",
    { email, segundos: String(minutos * 60) },
  );
}
