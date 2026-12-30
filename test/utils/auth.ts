// Auth simulado para los tests de sesión: datos ficticios, sin Supabase ni claves reales.
import { createClient } from "@supabase/supabase-js";

export const SUPABASE = "http://supabase.test";
export const AUTH = `${SUPABASE}/auth/v1`;
export const ID_DE_ANA = "00000000-0000-4000-8000-000000000001";

const enBase64Url = (valor: unknown) => Buffer.from(JSON.stringify(valor)).toString("base64url");

/** Una sesión como la que devuelve Auth, con el token aún vigente o ya caducado. */
export function sesionDeAna({ caducada = false } = {}) {
  const expira = Math.floor(Date.now() / 1000) + (caducada ? -60 : 3600);
  return {
    access_token: `${enBase64Url({ alg: "HS256", typ: "JWT" })}.${enBase64Url({ sub: ID_DE_ANA, exp: expira })}.${enBase64Url("firma")}`,
    refresh_token: "renovacion-ficticia",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: expira,
    user: { id: ID_DE_ANA },
  };
}

export async function clienteConSesion() {
  const guardado = new Map([["sesion", JSON.stringify(sesionDeAna())]]);
  return createClient(SUPABASE, "clave-publica-ficticia", {
    auth: {
      storageKey: "sesion",
      autoRefreshToken: false,
      storage: {
        getItem: (clave) => guardado.get(clave) ?? null,
        setItem: (clave, valor) => void guardado.set(clave, valor),
        removeItem: (clave) => void guardado.delete(clave),
      },
    },
  });
}

/** La cookie que escribe `@supabase/ssr` para el proyecto simulado. */
export function cookieDeAna(opciones?: { caducada?: boolean }) {
  return { name: "sb-supabase-auth-token", value: `base64-${enBase64Url(sesionDeAna(opciones))}` };
}

/** Lo que usa la app del almacén de cookies de `next/headers`. */
export function almacenDeCookies(lista: { name: string; value: string }[]) {
  return { getAll: () => lista, set: () => {} } as unknown as Awaited<ReturnType<typeof import("next/headers").cookies>>;
}
