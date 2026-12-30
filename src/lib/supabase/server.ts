import { type CookieMethodsServer, createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./database.types";

export const CUPO_AGOTADO = 429;
const ERROR_DEL_SERVIDOR = 500;

/** El servidor no ha podido contestar: no dice nada de lo que se le preguntaba. */
export const esFalloAjeno = (status: number): boolean => status === CUPO_AGOTADO || status >= ERROR_DEL_SERVIDOR;

/** El cliente de la sesión del usuario, sobre las cookies que se le den (las del servidor o las del proxy). */
export function crearClienteCon({ getAll, setAll }: CookieMethodsServer) {
  // Ante un cupo agotado o un fallo del servidor al renovar, la librería da la sesión por muerta y borra sus
  // cookies: no se le hace caso, porque Auth no ha dicho nada sobre ella (RF-36, RF-51).
  let sinRespuesta = false;
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!,
    {
      global: {
        fetch: async (...args: Parameters<typeof fetch>) => {
          const respuesta = await fetch(...args);
          sinRespuesta ||= esFalloAjeno(respuesta.status);
          return respuesta;
        },
      },
      cookies: {
        getAll,
        setAll: (list, headers) => {
          if (sinRespuesta && list.every(({ value }) => !value)) return;
          return setAll!(list, headers);
        },
      },
      // Ningún código del navegador las necesita, y Safari limita a 7 días las que escribe JavaScript (P13).
      cookieOptions: { httpOnly: true, secure: Boolean(process.env.VERCEL) },
    }
  );
}

/** `conservarSesion`: aunque Auth la dé por muerta, no se borran sus cookies (lo hace el proxy al abrir pantalla). */
export async function createClient({ conservarSesion = false } = {}) {
  const cookieStore = await cookies();
  return crearClienteCon({
    getAll: () => cookieStore.getAll(),
    setAll: (list) => {
      if (conservarSesion && list.every(({ value }) => !value)) return;
      try { list.forEach(({ name, value, options }) => cookieStore.set(name, value, options)); } catch {}
    },
  });
}
