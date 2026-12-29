// Añade y quita progenitores (padres) de una persona y rechaza los parentescos imposibles. 
// Una Filiacion es solo una pareja de ids: "este hijo tiene este progenitor".
// Rechaza uno mismo, el vínculo repetido, el tercero, los ciclos y menos de 12 años de diferencia, y da un solo motivo en ese orden.
import type { Arbol, Cambio, Filiacion, Resultado } from "./arbol";
import { primerDiaTrasAnios, ultimoDia, type FechaParcial } from "./fecha-parcial";
import { ordenarPersonas } from "./orden";
import type { Persona } from "./persona";

export type MotivoRechazo = "ficha_no_disponible" | "uno_mismo" | "vinculo_repetido" | "maximo_progenitores" | "ciclo" | "edad_minima";

export const MAX_PROGENITORES = 2;
export const EDAD_MINIMA_PROGENITOR = 12;

//¿hay una persona con ese id en el árbol?
function existe(arbol: Arbol, id: string): boolean {
  return arbol.personas.some((persona) => persona.id === id);
}

function idsDeProgenitores(arbol: Arbol, hijoId: string): readonly string[] {
  return arbol.filiaciones.filter((f) => f.hijoId === hijoId).map((f) => f.progenitorId);
}

export function progenitoresDe(arbol: Arbol, hijoId: string): readonly Persona[] {
  return idsDeProgenitores(arbol, hijoId).flatMap((id) => arbol.personas.filter((persona) => persona.id === id));
}

/** Hay ciclo si el hijo ya es antepasado, a cualquier distancia, de quien va a ser su progenitor. */
function creaCiclo(arbol: Arbol, { hijoId, progenitorId }: Filiacion): boolean {
  // Un Set recorre también lo que se le añade mientras tanto, y visita a cada antepasado una sola vez
  const antepasados = new Set([progenitorId]);
  for (const id of antepasados) {
    for (const anterior of idsDeProgenitores(arbol, id)) antepasados.add(anterior);
  }
  return antepasados.has(hijoId);
}

/** Si falta alguno de los dos nacimientos, no hay nada que comprobar. */
function cumpleEdadMinima(progenitor: FechaParcial | null | undefined, hijo: FechaParcial | null | undefined): boolean {
  if (!progenitor || !hijo) return true;
  return primerDiaTrasAnios(progenitor, EDAD_MINIMA_PROGENITOR) <= ultimoDia(hijo);
}

function puedeSerProgenitor(arbol: Arbol, { hijoId, progenitorId }: Filiacion): boolean {
  const nacimientoDe = (id: string) => arbol.personas.find((persona) => persona.id === id)?.nacimiento;
  return cumpleEdadMinima(nacimientoDe(progenitorId), nacimientoDe(hijoId));
}

function motivoDeRechazo(arbol: Arbol, filiacion: Filiacion): MotivoRechazo | undefined {
  const { hijoId, progenitorId } = filiacion;
  if (!existe(arbol, hijoId) || !existe(arbol, progenitorId)) return "ficha_no_disponible";
  if (hijoId === progenitorId) return "uno_mismo";
  const actuales = idsDeProgenitores(arbol, hijoId);
  if (actuales.includes(progenitorId)) return "vinculo_repetido";
  if (actuales.length >= MAX_PROGENITORES) return "maximo_progenitores";
  if (creaCiclo(arbol, filiacion)) return "ciclo";
  return puedeSerProgenitor(arbol, filiacion) ? undefined : "edad_minima";
}

export function anadirProgenitor(arbol: Arbol, filiacion: Filiacion): Cambio<Resultado<MotivoRechazo>> {
  const motivo = motivoDeRechazo(arbol, filiacion);
  if (motivo) return { arbol, resultado: { ok: false, motivo } };
  return { arbol: { ...arbol, filiaciones: [...arbol.filiaciones, filiacion] }, resultado: { ok: true } };
}

function soloNombre({ nombre, apellidos }: Persona) {
  return { nombre, apellidos };
}

export function primerVinculoIncompatible(arbol: Arbol, id: string, nacimiento: FechaParcial | null) {
  const editada = arbol.personas.find((persona) => persona.id === id);
  if (!editada) return undefined;
  const ids = idsDeProgenitores(arbol, id);
  const progenitores = arbol.personas.filter((persona) => ids.includes(persona.id));
  const progenitor = ordenarPersonas(progenitores).find((persona) => !cumpleEdadMinima(persona.nacimiento, nacimiento));
  if (progenitor) return { progenitor: soloNombre(progenitor), hijo: soloNombre(editada) };
  const hijos = arbol.personas.filter((persona) => idsDeProgenitores(arbol, persona.id).includes(id));
  const hijo = ordenarPersonas(hijos).find((persona) => !cumpleEdadMinima(nacimiento, persona.nacimiento));
  return hijo && { progenitor: soloNombre(editada), hijo: soloNombre(hijo) };
}

export function quitarProgenitor(arbol: Arbol, { hijoId, progenitorId }: Filiacion): Cambio<Resultado<"ficha_no_disponible">> {
  if (!existe(arbol, hijoId)) return { arbol, resultado: { ok: false, motivo: "ficha_no_disponible" } };
  const filiaciones = arbol.filiaciones.filter((f) => f.hijoId !== hijoId || f.progenitorId !== progenitorId);
  const sinCambios = filiaciones.length === arbol.filiaciones.length;
  return { arbol: sinCambios ? arbol : { ...arbol, filiaciones }, resultado: { ok: true } };
}
