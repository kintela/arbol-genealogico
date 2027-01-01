// Añade y quita progenitores (padres) de una persona y rechaza los parentescos imposibles. 
// Una Filiacion es solo una pareja de ids: "este hijo tiene este progenitor".
// Rechaza uno mismo, el vínculo repetido, el tercero, los ciclos, menos de 12 años de diferencia y dejar a una pareja
// como ascendiente y descendiente, y da un solo motivo en ese orden.
import type { Arbol, Cambio, Filiacion, FiliacionPedida, Resultado } from "./arbol";
import { primerDiaTrasAnios, ultimoDia, type FechaParcial } from "./fecha-parcial";
import { ordenarPersonas } from "./orden";
import type { ArbolConParejas, Pareja } from "./pareja";
import { soloNombre, type Persona } from "./persona";
import type { PersonaId } from "./persona-id";

export type MotivoRechazo = "ficha_no_disponible" | "uno_mismo" | "vinculo_repetido" | "maximo_progenitores" | "ciclo" | "edad_minima" | "pareja_parentesco";

export type ResultadoDeVinculo =
  | { readonly ok: true }
  /** `pareja` son las dos personas que se quedarían en línea, en el orden de la lista. */
  | { readonly ok: false; readonly motivo: MotivoRechazo; readonly pareja?: readonly Persona[] };

export const MAX_PROGENITORES = 2;
export const EDAD_MINIMA_PROGENITOR = 12;

//¿hay una persona con ese id en el árbol?
function existe(arbol: Arbol, id: PersonaId | null): boolean {
  return arbol.personas.some((persona) => persona.id === id);
}

function idsDeProgenitores(arbol: Arbol, hijoId: PersonaId): readonly PersonaId[] {
  return arbol.filiaciones.filter((f) => f.hijoId === hijoId).map((f) => f.progenitorId);
}

export function progenitoresDe(arbol: Arbol, hijoId: PersonaId): readonly Persona[] {
  return idsDeProgenitores(arbol, hijoId).flatMap((id) => arbol.personas.filter((persona) => persona.id === id));
}

/** Los antepasados de una persona, a cualquier distancia. */
export function ascendientesDe(arbol: Arbol, id: PersonaId): ReadonlySet<PersonaId> {
  // Un Set recorre también lo que se le añade mientras tanto, y visita a cada antepasado una sola vez
  const ascendientes = new Set(idsDeProgenitores(arbol, id));
  for (const ascendiente of ascendientes) {
    for (const anterior of idsDeProgenitores(arbol, ascendiente)) ascendientes.add(anterior);
  }
  return ascendientes;
}

/** Hay ciclo si el hijo ya es antepasado de quien va a ser su progenitor. */
function creaCiclo(arbol: Arbol, { hijoId, progenitorId }: Filiacion): boolean {
  return ascendientesDe(arbol, progenitorId).has(hijoId);
}

/** Si falta alguno de los dos nacimientos, no hay nada que comprobar. */
function cumpleEdadMinima(progenitor: FechaParcial | null | undefined, hijo: FechaParcial | null | undefined): boolean {
  if (!progenitor || !hijo) return true;
  return primerDiaTrasAnios(progenitor, EDAD_MINIMA_PROGENITOR) <= ultimoDia(hijo);
}

function puedeSerProgenitor(arbol: Arbol, { hijoId, progenitorId }: Filiacion): boolean {
  const nacimientoDe = (id: PersonaId) => arbol.personas.find((persona) => persona.id === id)?.nacimiento;
  return cumpleEdadMinima(nacimientoDe(progenitorId), nacimientoDe(hijoId));
}

/**
 * RF-14 de la spec 004: las parejas en las que, con el vínculo, una pasaría a ser ascendiente de la otra. Se
 * devuelve la que se nombra: la que tenga primero a la primera persona de la lista y, a igualdad, a la segunda.
 */
function parejaAfectada(arbol: ArbolConParejas, { hijoId, progenitorId }: Filiacion): readonly Persona[] | undefined {
  const arriba = new Set([progenitorId, ...ascendientesDe(arbol, progenitorId)]);
  const abajo = (id: PersonaId) => id === hijoId || ascendientesDe(arbol, id).has(hijoId);
  const afectadas = arbol.parejas.filter(
    ({ personaAId: a, personaBId: b }) => (arriba.has(a) && abajo(b)) || (arriba.has(b) && abajo(a)),
  );
  const lista = ordenarPersonas(arbol.personas);
  const lugares = ({ personaAId, personaBId }: Pareja) =>
    [personaAId, personaBId].map((id) => lista.findIndex((persona) => persona.id === id)).sort((a, b) => a - b);
  const [primera] = afectadas.map(lugares).sort(([a, b], [c, d]) => a! - c! || b! - d!);
  return primera?.map((lugar) => lista[lugar]!);
}

function motivoDeRechazo(arbol: Arbol, filiacion: Filiacion): Exclude<MotivoRechazo, "pareja_parentesco"> | undefined {
  const { hijoId, progenitorId } = filiacion;
  if (!existe(arbol, hijoId) || !existe(arbol, progenitorId)) return "ficha_no_disponible";
  if (hijoId === progenitorId) return "uno_mismo";
  const actuales = idsDeProgenitores(arbol, hijoId);
  if (actuales.includes(progenitorId)) return "vinculo_repetido";
  if (actuales.length >= MAX_PROGENITORES) return "maximo_progenitores";
  if (creaCiclo(arbol, filiacion)) return "ciclo";
  return puedeSerProgenitor(arbol, filiacion) ? undefined : "edad_minima";
}

export function anadirProgenitor(arbol: ArbolConParejas, filiacion: Filiacion): Cambio<ResultadoDeVinculo> {
  const motivo = motivoDeRechazo(arbol, filiacion);
  if (motivo) return { arbol, resultado: { ok: false, motivo } };
  const pareja = parejaAfectada(arbol, filiacion);
  if (pareja) return { arbol, resultado: { ok: false, motivo: "pareja_parentesco", pareja } };
  return { arbol: { ...arbol, filiaciones: [...arbol.filiaciones, filiacion] }, resultado: { ok: true } };
}

/** Los nombres de un vínculo, para explicar el rechazo por los 12 años. */
export function vinculoNombrado(arbol: Arbol, { hijoId, progenitorId }: Filiacion) {
  const progenitor = arbol.personas.find((persona) => persona.id === progenitorId);
  const hijo = arbol.personas.find((persona) => persona.id === hijoId);
  return progenitor && hijo ? { progenitor: soloNombre(progenitor), hijo: soloNombre(hijo) } : undefined;
}

export function primerVinculoIncompatible(arbol: Arbol, id: PersonaId | null, nacimiento: FechaParcial | null) {
  const editada = arbol.personas.find((persona) => persona.id === id);
  if (!editada) return undefined;
  const ids = idsDeProgenitores(arbol, editada.id);
  const progenitores = arbol.personas.filter((persona) => ids.includes(persona.id));
  const progenitor = ordenarPersonas(progenitores).find((persona) => !cumpleEdadMinima(persona.nacimiento, nacimiento));
  if (progenitor) return { progenitor: soloNombre(progenitor), hijo: soloNombre(editada) };
  const hijos = arbol.personas.filter((persona) => idsDeProgenitores(arbol, persona.id).includes(editada.id));
  const hijo = ordenarPersonas(hijos).find((persona) => !cumpleEdadMinima(nacimiento, persona.nacimiento));
  return hijo && { progenitor: soloNombre(editada), hijo: soloNombre(hijo) };
}

export function quitarProgenitor(arbol: Arbol, { hijoId, progenitorId }: FiliacionPedida): Cambio<Resultado<"ficha_no_disponible">> {
  if (!existe(arbol, hijoId)) return { arbol, resultado: { ok: false, motivo: "ficha_no_disponible" } };
  const filiaciones = arbol.filiaciones.filter((f) => f.hijoId !== hijoId || f.progenitorId !== progenitorId);
  const sinCambios = filiaciones.length === arbol.filiaciones.length;
  return { arbol: sinCambios ? arbol : { ...arbol, filiaciones }, resultado: { ok: true } };
}
