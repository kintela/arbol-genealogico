import { type AuthError, type Session } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { esRechazoDeAuth, leerSesion } from "@/lib/supabase/sesion";
import { BusinessError } from "@/shared/observability/errors";
import { flushReports, reportError } from "@/shared/observability/report";
import { trackBusinessMetric } from "@/shared/observability/track";
import { fetchJson, HttpError } from "@/shared/services/http";
import type { Contrasena } from "./domain/contrasena";
import type { Email } from "./domain/email";
import { claseDeFallo, motivoDe } from "./motivo";

export type Peticion = "registro" | "reenvio" | "recuperacion";
type TipoDeEnlace = "registro" | "recuperacion";

/** A quién se le envía: solo quien se registra crea una cuenta (plan 002, P2; plan 003, P1). */
const SE_ENVIA_A: Record<Peticion, ReadonlySet<string>> = {
  registro: new Set(["nueva", "pendiente"]),
  reenvio: new Set(["pendiente"]),
  recuperacion: new Set(["completa", "pendiente"]),
};

const ENVIO = "auth.envio_de_enlace";
export const GUARDADO = "auth.elegir_contrasena";

type Cliente = Awaited<ReturnType<typeof createAdminClient>>;
type Envio = { cliente: Cliente; email: Email; peticion: Peticion; vuelta: string };

const consultarEstado = ({ cliente, email }: Envio) => cliente.rpc("estado_para_enlace", { email });

/** Solo para la métrica: una recuperación con otro enlace aún vigente no es una nueva (plan 003, 3a). */
async function esReenvio({ cliente, email }: Envio): Promise<Record<string, string>> {
  const { data, error } = await cliente.rpc("con_enlace_vigente", { email });
  if (error) return {};
  return { reenvio: data ? "si" : "no" };
}

/** Auth usa el mismo código para «cupo agotado» y «hace menos de 1 minuto»: solo lo primero es un fallo. */
async function esEsperaEntreEnvios(envio: Envio, codigo: string | undefined): Promise<boolean> {
  return codigo === "over_email_send_rate_limit" && (await consultarEstado(envio)).data === "reciente";
}

/** Una cuenta completa recibe el enlace de recuperación; las demás, el de registro (plan 003, P1). */
function mandarEnlace({ cliente, email, vuelta }: Envio, estado: string) {
  return estado === "completa"
    ? cliente.auth.resetPasswordForEmail(email, { redirectTo: vuelta })
    : cliente.auth.signInWithOtp({ email, options: { emailRedirectTo: vuelta } });
}

/** Corre después de responder: nada de lo que pase aquí llega a quien pide el enlace (RF-3, RF-47). */
async function enviar(envio: Envio): Promise<void> {
  const { peticion } = envio;
  const { data: estado, error: sinEstado, status } = await consultarEstado(envio);
  if (sinEstado) return reportar(ENVIO, motivoDe(sinEstado, status));
  if (!SE_ENVIA_A[peticion].has(estado)) return;
  // Se pregunta antes de enviar: después, el enlace recién salido ya contaría como vigente.
  const atributos = { cuenta: estado, ...(estado === "completa" ? await esReenvio(envio) : {}) };
  const { error } = await mandarEnlace(envio, estado);
  if (!error) return trackBusinessMetric("auth.enlace_enviado", 1, atributos);
  if (await esEsperaEntreEnvios(envio, error.code)) return;
  reportar(ENVIO, motivoDe(error, error.status));
}

/** Solo el código: el mensaje de Supabase puede llevar el email. */
export function reportar(regla: string, codigo: string): void {
  reportError(new BusinessError(regla, codigo), { feature: "auth" });
}

const ESPERA_DE_AUTH_MS = 5_000;

const SIN_CONEXION = { ok: false as const, motivo: "sin_conexion" as const };
const LIMITE = { ok: false as const, motivo: "limite" as const };

/** La misma pregunta para cualquier email: `null` si Auth está en pie (P3); si no, qué contestar. */
async function falloDeAuth() {
  const clave = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!;
  try {
    await fetchJson(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/health`, {
      headers: { apikey: clave },
      retries: 1,
      timeoutMs: ESPERA_DE_AUTH_MS,
    });
    return null;
  } catch (error) {
    reportError(error, { feature: "auth" });
    const limitado = error instanceof HttpError && claseDeFallo(error.status) === "limite";
    return limitado ? LIMITE : SIN_CONEXION;
  }
}

export async function pedirEnlace(email: Email, peticion: Peticion) {
  // Al pedir el enlace, cualquier fallo se cuenta igual: no hay conexión (RF-21).
  if (await falloDeAuth()) return SIN_CONEXION;
  const cliente = await createAdminClient();
  const vuelta = `${(await headers()).get("origin")}/elegir-contrasena`;
  after(async () => {
    await enviar({ cliente, email, peticion, vuelta });
    await flushReports();
  });
  return { ok: true as const };
}

/** El enlace no sirve. Con una sesión iniciada se ofrece además ir a «Mis árboles» (RF-5). */
export async function noValido() {
  const sesion = await leerSesion(await createClient());
  return { ok: false as const, motivo: "no_valido" as const, conSesion: sesion.estado === "abierta" };
}

/** No gasta el enlace. Los tipos generados dicen `string`, pero da `null` si el enlace no sirve. */
async function mirarTipo(cliente: Cliente, codigo: string) {
  const { data, error, status } = await cliente.rpc("tipo_de_enlace", { codigo });
  return { tipo: data as TipoDeEnlace | null, error, status };
}

function noSePudoMirar(error: Parameters<typeof motivoDe>[0], status: number) {
  reportar(GUARDADO, motivoDe(error, status));
  return SIN_CONEXION;
}

export type Mirada = Awaited<ReturnType<typeof mirarTipo>>;

/**
 * Al guardar se consulta una sola vez (P4): la misma respuesta decide el guardado y la usa él. Volver a
 * preguntar permitiría dar por malo un enlace válido tras un fallo puntual (RF-24).
 */
export async function mirarEnlace(codigo: string): Promise<Mirada> {
  return mirarTipo(await createAdminClient(), codigo);
}

/** `null` si el enlace es de registro; si no, qué contestar. */
async function porQueNoSirve({ tipo, error, status }: Mirada) {
  if (error) return noSePudoMirar(error, status);
  return tipo === "registro" ? null : noValido();
}

/** Demasiados intentos no es un enlace malo ni un fallo grave (RF-24): se reporta con severidad baja. */
export function demasiadosIntentos(status: number, paso = "tipo_de_enlace") {
  reportError(new HttpError(status, `${paso}: demasiados intentos`), { feature: "auth" });
  return LIMITE;
}

/**
 * Abrir el enlace solo lo mira: un antivirus puede abrirlo antes que su dueño (RF-8). El enlace está en la
 * base de datos, que puede responder con Auth caído: por eso se pregunta a los dos a la vez (RF-21).
 */
export async function comprobarEnlace(codigo: string) {
  const cliente = await createAdminClient();
  const [sinAuth, { tipo, error, status }] = await Promise.all([falloDeAuth(), mirarTipo(cliente, codigo)]);
  if (error && claseDeFallo(status) === "limite") return demasiadosIntentos(status);
  if (error) return noSePudoMirar(error, status);
  if (sinAuth) return sinAuth;
  const rechazo = tipo ? null : await noValido();
  trackBusinessMetric("auth.enlace_abierto", 1, { resultado: rechazo ? "no_valido" : "valido", tipo: tipo ?? "desconocido" });
  return rechazo ?? { ok: true as const, tipo: tipo! };
}

export const motivoDeAuth = (error: AuthError): string => motivoDe(error, error.status);

export const gastarEnlace = (cliente: Cliente, codigo: string) => cliente.auth.verifyOtp({ token_hash: codigo, type: "email" });

/** Gasta el enlace y guarda la contraseña con el cliente sin cookies. */
async function guardarContrasena(cliente: Cliente, codigo: string, contrasena: Contrasena) {
  const { data, error } = await gastarEnlace(cliente, codigo);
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
export async function completarCuenta({ codigo, contrasena }: { codigo: string; contrasena: Contrasena }, mirada: Mirada) {
  const rechazo = await porQueNoSirve(mirada);
  if (rechazo) return rechazo;
  const cliente = await createAdminClient();
  const guardada = await guardarContrasena(cliente, codigo, contrasena);
  if (!guardada.ok) return guardada;
  const destino = await iniciarSesionCon(guardada.sesion);
  trackBusinessMetric("auth.cuenta_completada");
  return { ok: true as const, destino };
}
