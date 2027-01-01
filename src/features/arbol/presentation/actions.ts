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
  anadirPareja, anadirProgenitor, cambiarPareja, crearArbol, crearPersona, editarPersona, quitarPareja, quitarProgenitor, renombrarArbol,
} from "../composition";
import type { ErroresPersona } from "../domain/persona";
import {
  leerElegida, leerEntradaPareja, leerEntradaPersona, leerIdDeArbol, leerIdDePareja, leerIdDePersona,
} from "./entrada";

type OperacionDePareja = "anadir_pareja" | "cambiar_pareja";
type Paso = "guardar" | "anadir" | "quitar" | "quitar_pareja" | OperacionDePareja;

/** Sin sesión, sin permiso o sin árbol son respuestas esperadas: ni se reportan ni se cuentan (plan 002, 3c). */
const DENEGADOS: ReadonlySet<string> = new Set(["sin_sesion", "arbol_no_disponible", "sin_permiso"]);

/** En las parejas se dice además en qué operación (plan 004, 3a). */
function contarRechazo(motivo: string, operacion?: OperacionDePareja): void {
  trackBusinessMetric("arbol.rechazo", 1, { motivo, ...(operacion && { operacion }) });
}

const FICHAS_QUE_FALTAN: ReadonlySet<string> = new Set([
  "ficha_no_disponible", "progenitor_no_disponible", "persona_no_disponible",
]);

/** Rechazos tras los que lo que hay en pantalla ya no vale. Sin sesión no: se perdería lo escrito (plan 004, P10). */
const REPINTAN: ReadonlySet<string> = new Set([
  "pareja_repetida", "pareja_no_disponible", "ficha_no_disponible", "persona_no_disponible", "arbol_no_disponible", "sin_permiso",
]);

function contarMotivo(motivo: string, paso: Paso): void {
  if (DENEGADOS.has(motivo)) return;
  if (FICHAS_QUE_FALTAN.has(motivo)) {
    trackBusinessMetric("arbol.ficha_no_disponible", 1, { paso });
  } else {
    contarRechazo(motivo, paso === "anadir_pareja" || paso === "cambiar_pareja" ? paso : undefined);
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

type ResultadoDePareja = Awaited<ReturnType<typeof anadirPareja | typeof cambiarPareja>>;

/** Lo que sigue a añadir o cambiar una pareja: qué se repinta y qué se cuenta. */
function anotar(resultado: ResultadoDePareja, operacion: OperacionDePareja): void {
  if (resultado.ok || REPINTAN.has(resultado.motivo)) revalidatePath("/", "layout");
  if (resultado.ok) return;
  if (resultado.motivo === "datos_no_validos") {
    for (const [campo, error] of Object.entries(resultado.errores)) contarRechazo(`${campo}.${error}`, operacion);
  } else {
    contarMotivo(resultado.motivo, operacion);
  }
}

export async function anadirParejaAction(arbolId: string, personaId: string, datos: FormData) {
  const pedido = { personaId: leerIdDePersona(personaId), elegidaId: leerElegida(datos), entrada: leerEntradaPareja(datos) };
  const resultado = await anadirPareja(leerIdDeArbol(arbolId), pedido);
  anotar(resultado, "anadir_pareja");
  return resultado;
}

export async function cambiarParejaAction(arbolId: string, personaId: string, datos: FormData) {
  const pedido = { personaId: leerIdDePersona(personaId), parejaId: leerIdDePareja(datos), entrada: leerEntradaPareja(datos) };
  const resultado = await cambiarPareja(leerIdDeArbol(arbolId), pedido);
  anotar(resultado, "cambiar_pareja");
  return resultado;
}

export async function quitarParejaAction(arbolId: string, personaId: string, datos: FormData) {
  const otraId = leerIdDePersona(leerCampo(datos, "otraId"));
  const retirada = { personaId: leerIdDePersona(personaId), otraId, parejaId: leerIdDePareja(datos) };
  const resultado = await quitarPareja(leerIdDeArbol(arbolId), retirada);
  if (resultado.ok || REPINTAN.has(resultado.motivo)) revalidatePath("/", "layout");
  // Quitar no tiene reglas que contar: de sus rechazos solo se anota la ficha que falta (plan 004, 3a)
  if (!resultado.ok && FICHAS_QUE_FALTAN.has(resultado.motivo)) contarMotivo(resultado.motivo, "quitar_pareja");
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
