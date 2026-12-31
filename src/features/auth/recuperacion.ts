import type { AuthError, Session } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { esRechazoDeAuth, leerSesion, type Sesion } from "@/lib/supabase/sesion";
import { trackBusinessMetric } from "@/shared/observability/track";
import type { Contrasena } from "./domain/contrasena";
import { demasiadosIntentos, gastarEnlace, GUARDADO, type Mirada, motivoDeAuth, noValido, reportar } from "./enlace";
import { claseDeFallo, motivoDe } from "./motivo";

type Enlace = { codigo: string; contrasena: Contrasena };

/** Un fallo que no ha gastado el enlace: el formulario se queda, para reintentar (RF-14, RF-23, RF-24). */
function sinGastar(error: Parameters<typeof motivoDe>[0], status: number | undefined, paso: string) {
  const clase = claseDeFallo(status);
  if (clase === "limite") return demasiadosIntentos(status!, paso);
  reportar(GUARDADO, motivoDe(error, status));
  return { ok: false as const, motivo: clase === "sin_respuesta" ? ("sin_confirmar" as const) : ("fallo" as const) };
}

/** Con el enlace ya gastado no hay reintento: ni siquiera ante demasiados intentos (A1). */
function trasGastarlo(error: AuthError) {
  reportar(GUARDADO, motivoDeAuth(error));
  const sinRespuesta = claseDeFallo(error.status) === "sin_respuesta";
  return { ok: false as const, motivo: sinRespuesta ? ("sin_confirmar" as const) : ("no_guardada" as const) };
}

/** Una sesión guardada que no se puede comprobar cuenta como de otro: mejor pedir que la cierre (RF-25). */
function hayOtraCuenta(sesion: Sesion, usuarioId: string): boolean {
  if (sesion.estado === "abierta") return sesion.usuarioId !== usuarioId;
  return sesion.estado === "desconocida";
}

/** Ante una sesión que Auth da por muerta se borrarían las cookies, que pueden ser de otra cuenta (P9). */
const conservando = () => createClient({ conservarSesion: true });

/** Se pide siempre: con la misma contraseña Auth no cierra nada por su cuenta (P7). `true` si no ha podido. */
async function cerrarLasOtras(cliente: Awaited<ReturnType<typeof createAdminClient>>, sesion: Session) {
  const { error } = await cliente.auth.admin.signOut(sesion.access_token, "others");
  if (error) reportar("auth.cerrar_otras_sesiones", motivoDeAuth(error));
  return Boolean(error);
}

/** Si la sesión no se puede iniciar, se dice ahí mismo y no se manda a `/entrar` (RF-25). */
async function entrar(sesion: Session, sinCerrar: boolean) {
  const { error } = await (await conservando()).auth.setSession(sesion);
  if (!error) return { ok: true as const, destino: sinCerrar ? "/arboles?aviso=sesiones" : "/arboles" };
  reportar(GUARDADO, motivoDeAuth(error));
  // Con un cliente nuevo: el que ha fallado puede haber olvidado la sesión que había, aunque siga en las cookies.
  const conSesion = hayOtraCuenta(await leerSesion(await conservando()), sesion.user.id);
  return { ok: false as const, motivo: "sin_sesion" as const, conSesion, sinCerrar };
}

/** Los pasos de Auth usan el cliente sin cookies: las de la sesión se escriben al final (plan 003, P5). */
export async function cambiarContrasena({ codigo, contrasena }: Enlace, { tipo, error: sinMirar, status }: Mirada) {
  if (sinMirar) return sinGastar(sinMirar, status, "tipo_de_enlace");
  if (tipo !== "recuperacion") return noValido();
  const cliente = await createAdminClient();
  const { data, error } = await gastarEnlace(cliente, codigo);
  if (error) return esRechazoDeAuth(error) ? noValido() : sinGastar(error, error.status, "verificar_enlace");
  const { error: sinGuardar } = await cliente.auth.updateUser({ password: contrasena });
  // La misma contraseña que ya tenía es la que se pedía: se sigue como si se hubiera guardado (P6).
  if (sinGuardar && sinGuardar.code !== "same_password") return trasGastarlo(sinGuardar);
  const sinCerrar = await cerrarLasOtras(cliente, data.session!);
  trackBusinessMetric("auth.contrasena_recuperada", 1, { sesiones: sinCerrar ? "sin_cerrar" : "cerradas" });
  return entrar(data.session!, sinCerrar);
}
