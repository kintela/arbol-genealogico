import type { MotivoAlta } from "../application/anadir-progenitor";
import { MAX_PERSONAS } from "../domain/arbol";
import { anioDe, type FechaParcial } from "../domain/fecha-parcial";
import { EDAD_MINIMA_PROGENITOR, MAX_PROGENITORES } from "../domain/filiacion";
import type { ErroresPersona, Persona } from "../domain/persona";

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/** Muestra la fecha con la precisión con la que se guardó (RF-3). */
export function formatearFecha(fecha: FechaParcial): string {
  const [, mes, dia] = fecha.split("-");
  const anio = String(anioDe(fecha));
  if (mes === undefined) return anio;
  const mesYAnio = `${MESES[Number(mes) - 1]} de ${anio}`;
  return dia === undefined ? mesYAnio : `${Number(dia)} de ${mesYAnio}`;
}

export function formatearAnios({ nacimiento, defuncion }: Pick<Persona, "nacimiento" | "defuncion">): string {
  if (nacimiento && defuncion) return `${anioDe(nacimiento)}–${anioDe(defuncion)}`;
  if (nacimiento) return `n. ${anioDe(nacimiento)}`;
  return defuncion ? `† ${anioDe(defuncion)}` : "";
}

type Campo = keyof ErroresPersona;

const USA_FORMATO = "Usa AAAA, AAAA-MM o AAAA-MM-DD.";

const MENSAJES_DE_CAMPO: { readonly [C in Campo]-?: Record<NonNullable<ErroresPersona[C]>, string> } = {
  nombre: {
    obligatorio: "El nombre es obligatorio.",
    demasiado_largo: "El nombre no puede superar los 100 caracteres.",
  },
  apellidos: { demasiado_largo: "Los apellidos no pueden superar los 100 caracteres." },
  nacimiento: {
    no_valida: `La fecha de nacimiento no es válida. ${USA_FORMATO}`,
    futura: "La fecha de nacimiento no puede ser posterior a hoy.",
  },
  defuncion: {
    no_valida: `La fecha de defunción no es válida. ${USA_FORMATO}`,
    futura: "La fecha de defunción no puede ser posterior a hoy.",
    anterior_al_nacimiento: "La fecha de defunción no puede ser anterior a la de nacimiento.",
  },
};

export function mensajesDeErrores(errores: ErroresPersona): Partial<Record<Campo, string>> {
  return Object.fromEntries(
    Object.entries(errores).map(([campo, motivo]) => {
      const mensajes: Record<string, string> = MENSAJES_DE_CAMPO[campo as Campo];
      return [campo, mensajes[motivo]];
    }),
  );
}

export type MotivoConTexto = MotivoAlta | "limite_de_fichas";

const MENSAJES_DE_RECHAZO: Record<Exclude<MotivoConTexto, "progenitor_no_disponible" | "edad_minima">, string> = {
  limite_de_fichas: `El árbol ya tiene ${MAX_PERSONAS} fichas, que es el límite. No se pueden crear más.`,
  ficha_no_disponible: "Esta ficha ya no está disponible.",
  uno_mismo: "Una persona no puede ser su propio progenitor.",
  vinculo_repetido: "Esa persona ya consta como progenitor.",
  maximo_progenitores: `Ya tiene ${MAX_PROGENITORES} progenitores. Quita uno antes de añadir otro.`,
  ciclo: "No se puede añadir: esa persona es descendiente y se crearía un ciclo.",
};

function tieneQueSerMayor(progenitor: string, hijo: string): string {
  return `${progenitor} tiene que ser al menos ${EDAD_MINIMA_PROGENITOR} años mayor que ${hijo}.`;
}

type NombreGuardado = Pick<Persona, "nombre" | "apellidos">;

/** El rechazo al editar, con los nombres guardados que devuelve el servidor (RF-35). */
export function mensajeDeVinculoIncompatible({ progenitor, hijo }: { progenitor: NombreGuardado; hijo: NombreGuardado }): string {
  return `La fecha de nacimiento no encaja: ${tieneQueSerMayor(nombreCompleto(progenitor), nombreCompleto(hijo))}`;
}

/** `progenitor` es el nombre de la persona elegida y `hijo`, el de la ficha: solo los usan los motivos que los nombran. */
export function mensajeDeRechazo(motivo: MotivoConTexto, progenitor = "La persona elegida", hijo = "su hijo"): string {
  if (motivo === "progenitor_no_disponible") return `${progenitor} ya no está disponible.`;
  if (motivo === "edad_minima") return `No se puede añadir: ${tieneQueSerMayor(progenitor, hijo)}`;
  return MENSAJES_DE_RECHAZO[motivo];
}

export function nombreCompleto({ nombre, apellidos }: Pick<Persona, "nombre" | "apellidos">): string {
  return [nombre, apellidos].filter(Boolean).join(" ");
}

/** El nombre con los años que se conozcan, como en la lista (RF-6, RF-28). */
export function nombreConAnios(persona: Persona): string {
  return [nombreCompleto(persona), formatearAnios(persona)].filter(Boolean).join(" ");
}
