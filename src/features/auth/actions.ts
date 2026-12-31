"use server";

import { leerCampo, leerTexto } from "@/shared/utils/formulario";
import { rutaDeVuelta } from "@/shared/utils/rutas";
import { validarContrasena } from "./domain/contrasena";
import { validarEmail } from "./domain/email";
import { completarCuenta, comprobarEnlace, mirarEnlace, type Peticion, pedirEnlace } from "./enlace";
import { cambiarContrasena } from "./recuperacion";
import { cerrarSesion, iniciarSesion } from "./sesion";

async function conEmail(datos: FormData, peticion: Peticion) {
  const resultado = validarEmail(leerCampo(datos, "email"));
  return resultado.ok ? pedirEnlace(resultado.email, peticion) : resultado;
}

export async function registrarseAction(datos: FormData) {
  return conEmail(datos, "registro");
}

export async function pedirEnlaceAction(datos: FormData) {
  return conEmail(datos, "reenvio");
}

export async function recuperarAction(datos: FormData) {
  return conEmail(datos, "recuperacion");
}

export async function comprobarEnlaceAction(codigo: unknown) {
  return comprobarEnlace(leerTexto(codigo));
}

/** La contraseña se valida antes de mirar el enlace: una que no sirve no puede gastarlo (RF-46). */
export async function elegirContrasenaAction(codigo: unknown, datos: FormData) {
  const resultado = validarContrasena(leerCampo(datos, "contrasena"), leerCampo(datos, "repeticion"));
  if (!resultado.ok) return resultado;
  const enlace = { codigo: leerTexto(codigo), contrasena: resultado.contrasena };
  const mirada = await mirarEnlace(enlace.codigo);
  return mirada.tipo === "registro" ? completarCuenta(enlace, mirada) : cambiarContrasena(enlace, mirada);
}

export async function iniciarSesionAction(volver: unknown, datos: FormData) {
  const email = validarEmail(leerCampo(datos, "email"));
  const contrasena = leerCampo(datos, "contrasena");
  if (!email.ok || !contrasena) {
    return {
      ok: false as const,
      motivo: "campos" as const,
      ...(!email.ok && { email: email.motivo }),
      ...(!contrasena && { contrasena: "falta" as const }),
    };
  }
  const resultado = await iniciarSesion(email.email, contrasena);
  return resultado.ok ? { ok: true as const, destino: rutaDeVuelta(leerTexto(volver)) } : resultado;
}

export async function cerrarSesionAction() {
  const { ok } = await cerrarSesion();
  return ok ? { ok: true as const, destino: "/entrar" } : { ok: false as const };
}
