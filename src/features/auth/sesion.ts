import type { AuthError, Session } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient, CUPO_AGOTADO } from "@/lib/supabase/server";
import { esSinSesion } from "@/lib/supabase/sesion";
import { BusinessError } from "@/shared/observability/errors";
import { reportError } from "@/shared/observability/report";
import { trackBusinessMetric } from "@/shared/observability/track";
import { HttpError } from "@/shared/services/http";
import type { Email } from "./domain/email";

/** Lo mínimo que tarda un fallo: así el tiempo no distingue si la cuenta existe (plan 002, P10). */
const ESPERA_MINIMA_DE_UN_FALLO_MS = 1_000;
const INICIO = "auth.iniciar_sesion";
/**
 * Los únicos rechazos que hablan de la cuenta: todos se cuentan igual, para no revelar si existe.
 * Cualquier otro (p. ej. una clave que no vale) es un fallo de la aplicación y se reporta.
 */
const DE_CREDENCIALES = new Set(["invalid_credentials", "email_not_confirmed", "phone_not_confirmed", "user_banned"]);

type Cliente = Awaited<ReturnType<typeof createAdminClient>>;
type Fallo = { motivo: "credenciales" | "limite" } | { motivo: "sin_conexion"; codigo: string };

const codigoDeError = (error: AuthError): string => error.code ?? error.name;
const sinConexion = (codigo: string): Fallo => ({ motivo: "sin_conexion", codigo });

function falloDe(error: AuthError): Fallo {
  if (error.status === CUPO_AGOTADO) return { motivo: "limite" };
  return DE_CREDENCIALES.has(codigoDeError(error)) ? { motivo: "credenciales" } : sinConexion(codigoDeError(error));
}

/** La sesión que Auth abre con esas credenciales, solo si la cuenta está completa (RF-8). */
async function abrirSesion(cliente: Cliente, email: Email, contrasena: string): Promise<{ sesion: Session } | Fallo> {
  const { data, error } = await cliente.auth.signInWithPassword({ email, password: contrasena });
  if (error) return falloDe(error);
  const { data: completa, error: sinComprobar } = await cliente.rpc("mi_cuenta_completa");
  if (completa) return { sesion: data.session };
  // La sesión recién abierta no debe quedar viva: puede ser de una contraseña puesta con una petición directa.
  await cliente.auth.admin.signOut(data.session.access_token, "local");
  return sinComprobar ? sinConexion(sinComprobar.code) : { motivo: "credenciales" };
}

/** Las cookies se escriben al final, cuando ya se sabe que se puede entrar. */
async function entrar(sesion: Session): Promise<Fallo | null> {
  const { error } = await (await createClient()).auth.setSession(sesion);
  return error ? sinConexion(codigoDeError(error)) : null;
}

/** Solo el código: el mensaje de Supabase puede llevar el email. Los rechazos esperados no se reportan. */
function anotar(fallo: Fallo): void {
  if (fallo.motivo === "sin_conexion") {
    return void reportError(new BusinessError(INICIO, fallo.codigo), { feature: "auth" });
  }
  // Demasiados intentos es un freno de terceros, de severidad baja.
  if (fallo.motivo === "limite") reportError(new HttpError(CUPO_AGOTADO, INICIO), { feature: "auth" });
  trackBusinessMetric("auth.sesion", 1, { resultado: fallo.motivo });
}

const pausa = (ms: number) => new Promise((resolver) => setTimeout(resolver, ms));

/** La contraseña va como texto: exigirle aquí las reglas revelaría cuáles son válidas (plan 002, 1.6). */
export async function iniciarSesion(email: Email, contrasena: string) {
  const inicio = Date.now();
  // Con la clave secreta, para que Auth cuente los intentos por la IP del visitante (plan 002, 1.3).
  const abierta = await abrirSesion(await createAdminClient(), email, contrasena);
  const fallo = "sesion" in abierta ? await entrar(abierta.sesion) : abierta;
  if (!fallo) {
    trackBusinessMetric("auth.sesion", 1, { resultado: "iniciada" });
    return { ok: true as const };
  }
  anotar(fallo);
  await pausa(inicio + ESPERA_MINIMA_DE_UN_FALLO_MS - Date.now());
  return { ok: false as const, motivo: fallo.motivo };
}

const sigueAbierta = (error: AuthError) => {
  reportError(new HttpError(error.status ?? 0, "auth.cerrar_sesion"), { feature: "auth" });
  return { ok: false };
};

/**
 * `signOut` a secas cierra todos los dispositivos, y con `local` borra las cookies aunque falle la petición:
 * primero se revoca en Auth y solo si responde se borran (plan 002, P11).
 */
export async function cerrarSesion(): Promise<{ ok: boolean }> {
  const cliente = await createClient();
  const { data, error } = await cliente.auth.getSession();
  if (error && !esSinSesion(error)) return sigueAbierta(error);
  if (data.session) {
    const { error: sinRevocar } = await cliente.auth.admin.signOut(data.session.access_token, "local");
    if (sinRevocar && !esSinSesion(sinRevocar)) return sigueAbierta(sinRevocar);
    await cliente.auth.signOut({ scope: "local" });
  }
  return { ok: true };
}
