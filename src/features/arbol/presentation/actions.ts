// es la puerta de entrada desde el navegador: 
// recibe lo que manda el formulario, llama al caso de uso y devuelve el resultado. 
// En POO sería un ArbolController, con cuatro métodos: crear, editar, añadir progenitor y quitar progenitor.
"use server";
// Convierte estas funciones en Server Actions de Next. 
// El navegador puede llamarlas como una función normal, pero se ejecutan en el servidor. 
// Next hace la petición HTTP por ti, sin rutas ni fetch.
import { revalidatePath } from "next/cache";
import { trackBusinessMetric } from "@/shared/observability/track";
import { leerCampo } from "@/shared/utils/formulario";
import {
  anadirProgenitor, crearArbol, crearPersona, editarPersona, quitarProgenitor, renombrarArbol,
} from "../composition";
import type { ErroresPersona } from "../domain/persona";
import { leerEntradaPersona, leerIdDeArbol, leerIdDePersona } from "./entrada";

type Paso = "guardar" | "anadir" | "quitar";

/** Sin sesión, sin permiso o sin árbol son respuestas esperadas: ni se reportan ni se cuentan (plan 002, 3c). */
const DENEGADOS: ReadonlySet<string> = new Set(["sin_sesion", "arbol_no_disponible", "sin_permiso"]);

function contarRechazo(motivo: string): void {
  trackBusinessMetric("arbol.rechazo", 1, { motivo });
}

function contarMotivo(motivo: string, paso: Paso): void {
  if (DENEGADOS.has(motivo)) return;
  if (motivo === "ficha_no_disponible" || motivo === "progenitor_no_disponible") {
    trackBusinessMetric("arbol.ficha_no_disponible", 1, { paso });
  } else {
    contarRechazo(motivo);
  }
}

function contarErrores(errores: ErroresPersona): void {
  for (const [campo, error] of Object.entries(errores)) contarRechazo(`${campo}.${error}`);
}

//FormData: los campos del formulario, tal como los envía el navegador.
export async function crearPersonaAction(arbolId: string, datos: FormData) {
  const resultado = await crearPersona(leerIdDeArbol(arbolId), leerEntradaPersona(datos));
  if (resultado.ok) {
    trackBusinessMetric("arbol.ficha_guardada", 1, { operacion: "crear", primera: resultado.primera ? "si" : "no" });
    revalidatePath("/", "layout");//le dice a Next que todas las páginas han quedado anticuadas, para que muestren el cambio.
  } else if (resultado.motivo === "datos_no_validos") {
    contarErrores(resultado.errores);
  } else {
    contarMotivo(resultado.motivo, "guardar");
  }
  return resultado;
}

export async function editarPersonaAction(arbolId: string, id: string, datos: FormData) {
  const resultado = await editarPersona(leerIdDeArbol(arbolId), leerIdDePersona(id), leerEntradaPersona(datos));
  if (resultado.ok) {
    trackBusinessMetric("arbol.ficha_guardada", 1, { operacion: "editar" });
    revalidatePath("/", "layout");
  } else if (resultado.motivo === "datos_no_validos") {
    contarErrores(resultado.errores);
    if (resultado.vinculo) contarRechazo("nacimiento.edad_minima");
  } else {
    contarMotivo(resultado.motivo, "guardar");
  }
  return resultado;
}

export async function anadirProgenitorAction(arbolId: string, hijoId: string, datos: FormData) {
  const filiacion = { hijoId: leerIdDePersona(hijoId), progenitorId: leerIdDePersona(leerCampo(datos, "progenitorId")) };
  const resultado = await anadirProgenitor(leerIdDeArbol(arbolId), filiacion);
  if (resultado.ok) {
    trackBusinessMetric("arbol.progenitor_anadido");
    revalidatePath("/", "layout");
  } else {
    contarMotivo(resultado.motivo, "anadir");
  }
  return resultado;
}

export async function quitarProgenitorAction(arbolId: string, hijoId: string, progenitorId: string) {
  const filiacion = { hijoId: leerIdDePersona(hijoId), progenitorId: leerIdDePersona(progenitorId) };
  const resultado = await quitarProgenitor(leerIdDeArbol(arbolId), filiacion);
  if (resultado.ok) revalidatePath("/", "layout");
  else contarMotivo(resultado.motivo, "quitar");
  return resultado;
}

export async function crearArbolAction(datos: FormData) {
  const resultado = await crearArbol(leerCampo(datos, "nombre"));
  if (resultado.ok) {
    trackBusinessMetric("arbol.creado");
    revalidatePath("/arboles");
  } else if (resultado.motivo === "datos_no_validos") {
    contarRechazo(`nombre.${resultado.errores.nombre}`);
  } else if (resultado.motivo === "limite_de_arboles") {
    contarRechazo(resultado.motivo);
  }
  return resultado;
}

export async function renombrarArbolAction(arbolId: string, datos: FormData) {
  const resultado = await renombrarArbol(leerIdDeArbol(arbolId), leerCampo(datos, "nombre"));
  if (resultado.ok) revalidatePath("/", "layout");
  else if (resultado.motivo === "datos_no_validos") contarRechazo(`nombre.${resultado.errores.nombre}`);
  return resultado;
}
