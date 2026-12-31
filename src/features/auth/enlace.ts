import { type AuthError, type Session } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { esRechazoDeAuth, leerSesion } from "@/lib/supabase/sesion";
import { BusinessError } from "@/shared/observability/errors";
import { flushReports, reportError } from "@/shared/observability/report";
import { trackBusinessMetric } from "@/shared/observability/track";
import { fetchJson } from "@/shared/services/http";
import type { Contrasena } from "./domain/contrasena";
import type { Email } from "./domain/email";
import { motivoDe } from "./motivo";

export type Peticion = "registro" | "reenvio";

/** A quién se le envía: solo quien se registra crea una cuenta (P2). */
const SE_ENVIA_A: Record<Peticion, ReadonlySet<string>> = {
  registro: new Set(["nueva", "pendiente"]),
  reenvio: new Set(["pendiente"]),
};

const ENVIO = "auth.envio_de_enlace";
const GUARDADO = "auth.elegir_contrasena";

type Cliente = Awaited<ReturnType<typeof createAdminClient>>;
type Envio = { cliente: Cliente; email: Email; peticion: Peticion; vuelta: string };

const consultarEstado = ({ cliente, email }: Envio) => cliente.rpc("estado_para_enlace", { email });

/** Auth usa el mismo código para «cupo agotado» y «hace menos de 1 minuto»: solo lo primero es un fallo. */
async function esEsperaEntreEnvios(envio: Envio, codigo: string | undefined): Promise<boolean> {
  return codigo === "over_email_send_rate_limit" && (await consultarEstado(envio)).data === "reciente";
}

/** Corre después de responder: nada de lo que pase aquí llega a quien pide el enlace (RF-3, RF-47). */
async function enviar(envio: Envio): Promise<void> {
  const { cliente, email, peticion, vuelta } = envio;
  const { data: estado, error: sinEstado, status } = await consultarEstado(envio);
  if (sinEstado) return reportar(ENVIO, motivoDe(sinEstado, status));
  if (!SE_ENVIA_A[peticion].has(estado)) return;
  const { error } = await cliente.auth.signInWithOtp({ email, options: { emailRedirectTo: vuelta } });
  if (!error) return trackBusinessMetric("auth.enlace_enviado", 1, { cuenta: estado });
  if (await esEsperaEntreEnvios(envio, error.code)) return;
  reportar(ENVIO, motivoDe(error, error.status));
}

/** Solo el código: el mensaje de Supabase puede llevar el email. */
function reportar(regla: string, codigo: string): void {
  reportError(new BusinessError(regla, codigo), { feature: "auth" });
}

const ESPERA_DE_AUTH_MS = 5_000;

/** La misma pregunta para cualquier email: solo dice si Auth está en pie (P3). */
async function authResponde(): Promise<boolean> {
  const clave = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!;
  try {
    await fetchJson(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/health`, {
      headers: { apikey: clave },
      retries: 1,
      timeoutMs: ESPERA_DE_AUTH_MS,
    });
    return true;
  } catch (error) {
    reportError(error, { feature: "auth" });
    return false;
  }
}

export async function pedirEnlace(email: Email, peticion: Peticion) {
  if (!(await authResponde())) return SIN_CONEXION;
  const cliente = await createAdminClient();
  const vuelta = `${(await headers()).get("origin")}/elegir-contrasena`;
  after(async () => {
    await enviar({ cliente, email, peticion, vuelta });
    await flushReports();
  });
  return { ok: true as const };
}

const SIN_CONEXION = { ok: false as const, motivo: "sin_conexion" as const };

/** El enlace no sirve. Con una sesión iniciada se ofrece además ir a «Mis árboles» (RF-5). */
async function noValido() {
  const sesion = await leerSesion(await createClient());
  return { ok: false as const, motivo: "no_valido" as const, conSesion: sesion.estado === "abierta" };
}

/** `null` si el enlace sirve; si no, qué contestar. Mirarlo no lo gasta. */
async function porQueNoSirve(cliente: Cliente, codigo: string) {
  const { data: vigente, error, status } = await cliente.rpc("enlace_vigente", { codigo });
  if (error) {
    reportar(GUARDADO, motivoDe(error, status));
    return SIN_CONEXION;
  }
  return vigente ? null : noValido();
}

/** Abrir el enlace solo lo mira: un antivirus puede abrirlo antes que su dueño (RF-49). */
export async function comprobarEnlace(codigo: string) {
  const rechazo = await porQueNoSirve(await createAdminClient(), codigo);
  if (rechazo?.motivo !== "sin_conexion") {
    trackBusinessMetric("auth.enlace_abierto", 1, { resultado: rechazo ? "no_valido" : "valido" });
  }
  return rechazo ?? { ok: true as const };
}

const motivoDeAuth = (error: AuthError): string => motivoDe(error, error.status);

/** Gasta el enlace y guarda la contraseña con el cliente sin cookies. */
async function guardarContrasena(cliente: Cliente, codigo: string, contrasena: Contrasena) {
  const { data, error } = await cliente.auth.verifyOtp({ token_hash: codigo, type: "email" });
  if (error) {
    if (esRechazoDeAuth(error)) return noValido();
    reportar(GUARDADO, motivoDeAuth(error));
    return SIN_CONEXION;
  }
  const { error: sinGuardar } = await cliente.auth.updateUser({ password: contrasena });
  if (sinGuardar) {
    reportar(GUARDADO, motivoDeAuth(sinGuardar));
    return { ok: false as const, motivo: "no_guardada" as const };
  }
  return { ok: true as const, sesion: data.session! };
}

/** La cuenta ya está completa: si la sesión no se puede iniciar, se manda a iniciarla a mano. */
async function iniciarSesionCon(sesion: Session): Promise<"/arboles" | "/entrar"> {
  const { error } = await (await createClient()).auth.setSession(sesion);
  if (!error) return "/arboles";
  reportar(GUARDADO, motivoDeAuth(error));
  return "/entrar";
}

/**
 * Completa la cuenta (plan 002, P7). Los pasos de Auth usan el cliente sin cookies: las de la sesión se
 * escriben al final, así que un fallo no cambia la sesión que hubiera (RF-5).
 */
export async function completarCuenta({ codigo, contrasena }: { codigo: string; contrasena: Contrasena }) {
  const cliente = await createAdminClient();
  const rechazo = await porQueNoSirve(cliente, codigo);
  if (rechazo) return rechazo;
  const guardada = await guardarContrasena(cliente, codigo, contrasena);
  if (!guardada.ok) return guardada;
  const destino = await iniciarSesionCon(guardada.sesion);
  trackBusinessMetric("auth.cuenta_completada");
  return { ok: true as const, destino };
}
