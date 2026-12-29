// es la puerta de entrada desde el navegador: 
// recibe lo que manda el formulario, llama al caso de uso y devuelve el resultado. 
// En POO sería un ArbolController, con cuatro métodos: crear, editar, añadir progenitor y quitar progenitor.
"use server";
// Convierte estas funciones en Server Actions de Next. 
// El navegador puede llamarlas como una función normal, pero se ejecutan en el servidor. 
// Next hace la petición HTTP por ti, sin rutas ni fetch.
import { revalidatePath } from "next/cache";
import { trackBusinessMetric } from "@/shared/observability/track";
import { anadirProgenitor, crearPersona, editarPersona, quitarProgenitor } from "../composition";
import type { ErroresPersona } from "../domain/persona";
import { leerCampo, leerEntradaPersona, leerTexto } from "./entrada";

function contarNoDisponible(paso: "guardar" | "anadir" | "quitar"): void {
  trackBusinessMetric("arbol.ficha_no_disponible", 1, { paso });
}

function contarRechazo(motivo: string): void {
  trackBusinessMetric("arbol.rechazo", 1, { motivo });
}

function contarErrores(errores: ErroresPersona): void {
  for (const [campo, error] of Object.entries(errores)) contarRechazo(`${campo}.${error}`);
}

//FormData: los campos del formulario, tal como los envía el navegador.
export async function crearPersonaAction(datos: FormData) {
  const resultado = await crearPersona(leerEntradaPersona(datos));
  if (resultado.ok) {
    trackBusinessMetric("arbol.ficha_guardada", 1, { operacion: "crear" });
    revalidatePath("/", "layout");//le dice a Next que todas las páginas han quedado anticuadas, para que muestren el cambio.
  } else if (resultado.motivo === "datos_no_validos") {
    contarErrores(resultado.errores);
  } else {
    contarRechazo(resultado.motivo);
  }
  return resultado;
}

export async function editarPersonaAction(id: string, datos: FormData) {
  const resultado = await editarPersona(leerTexto(id), leerEntradaPersona(datos));
  if (resultado.ok) {
    trackBusinessMetric("arbol.ficha_guardada", 1, { operacion: "editar" });
    revalidatePath("/", "layout");
  } else if (resultado.motivo === "datos_no_validos") {
    contarErrores(resultado.errores);
    if (resultado.vinculo) contarRechazo("nacimiento.edad_minima");
  } else {
    contarNoDisponible("guardar");
  }
  return resultado;
}

export async function anadirProgenitorAction(hijoId: string, datos: FormData) {
  const resultado = await anadirProgenitor({ hijoId: leerTexto(hijoId), progenitorId: leerCampo(datos, "progenitorId") });
  if (resultado.ok) {
    trackBusinessMetric("arbol.progenitor_anadido");
    revalidatePath("/", "layout");
  } else if (resultado.motivo === "ficha_no_disponible" || resultado.motivo === "progenitor_no_disponible") {
    contarNoDisponible("anadir");
  } else {
    contarRechazo(resultado.motivo);
  }
  return resultado;
}

export async function quitarProgenitorAction(hijoId: string, progenitorId: string) {
  const resultado = await quitarProgenitor({ hijoId: leerTexto(hijoId), progenitorId: leerTexto(progenitorId) });
  if (resultado.ok) revalidatePath("/", "layout");
  else contarNoDisponible("quitar");
  return resultado;
}
