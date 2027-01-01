import type { MotivoAlta } from "../application/anadir-progenitor";
import type { Rol } from "../domain/acceso";
import { MAX_PERSONAS } from "../domain/arbol";
import { anioDe, type FechaParcial } from "../domain/fecha-parcial";
import { EDAD_MINIMA_PROGENITOR, MAX_PROGENITORES } from "../domain/filiacion";
import type { ErrorNombreArbol } from "../domain/nombre-arbol";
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

type NombreGuardado = Pick<Persona, "nombre" | "apellidos">;

/** A qué pareja se refiere el motivo de cada fecha. */
type Nombrados = { readonly nacimiento?: NombreGuardado; readonly defuncion?: NombreGuardado };

/** Los motivos que nombran a una pareja son funciones de su nombre. */
type Mensaje = string | ((pareja: string) => string);

const NACIMIENTO_NO_ENCAJA = "La fecha de nacimiento no encaja: es posterior";
const DEFUNCION_NO_ENCAJA = "La fecha de defunción no encaja: es anterior";

export const USA_FORMATO = "Usa AAAA, AAAA-MM o AAAA-MM-DD.";

const MENSAJES_DE_CAMPO: { readonly [C in Campo]-?: Record<NonNullable<ErroresPersona[C]>, Mensaje> } = {
  nombre: {
    obligatorio: "El nombre es obligatorio.",
    demasiado_largo: "El nombre no puede superar los 100 caracteres.",
  },
  apellidos: { demasiado_largo: "Los apellidos no pueden superar los 100 caracteres." },
  nacimiento: {
    no_valida: `La fecha de nacimiento no es válida. ${USA_FORMATO}`,
    futura: "La fecha de nacimiento no puede ser posterior a hoy.",
    tras_morir_pareja: (pareja) => `${NACIMIENTO_NO_ENCAJA} a la defunción de ${pareja}, su pareja.`,
    tras_inicio: (pareja) => `${NACIMIENTO_NO_ENCAJA} al inicio de la relación con ${pareja}.`,
    tras_fin: (pareja) => `${NACIMIENTO_NO_ENCAJA} al fin de la relación con ${pareja}.`,
  },
  defuncion: {
    no_valida: `La fecha de defunción no es válida. ${USA_FORMATO}`,
    futura: "La fecha de defunción no puede ser posterior a hoy.",
    anterior_al_nacimiento: "La fecha de defunción no puede ser anterior a la de nacimiento.",
    antes_de_nacer_pareja: (pareja) => `${DEFUNCION_NO_ENCAJA} al nacimiento de ${pareja}, su pareja.`,
    antes_del_inicio: (pareja) => `${DEFUNCION_NO_ENCAJA} al inicio de la relación con ${pareja}.`,
    antes_del_fin: (pareja) => `${DEFUNCION_NO_ENCAJA} al fin de la relación con ${pareja}.`,
  },
};

export function mensajesDeErrores(errores: ErroresPersona, nombrados: Nombrados = {}): Partial<Record<Campo, string>> {
  return Object.fromEntries(
    Object.entries(errores).map(([campo, motivo]) => {
      const mensajes: Record<string, Mensaje> = MENSAJES_DE_CAMPO[campo as Campo];
      const mensaje = mensajes[motivo]!;
      if (typeof mensaje === "string") return [campo, mensaje];
      const nombrada = nombrados[campo as keyof Nombrados];
      return [campo, mensaje(nombrada ? nombreCompleto(nombrada) : "la otra persona")];
    }),
  );
}

export type MotivoConTexto = MotivoAlta | "limite_de_fichas" | "sin_permiso";

export const ARBOL_NO_DISPONIBLE = "Este árbol no está disponible.";

type ConNombres = "progenitor_no_disponible" | "edad_minima" | "pareja_parentesco";

const MENSAJES_DE_RECHAZO: Record<Exclude<MotivoConTexto, ConNombres>, string> = {
  limite_de_fichas: `El árbol ya tiene ${MAX_PERSONAS} fichas, que es el límite. No se pueden crear más.`,
  ficha_no_disponible: "Esta ficha ya no está disponible.",
  sin_permiso: "Tu rol en este árbol solo permite consultar.",
  uno_mismo: "Una persona no puede ser su propio progenitor.",
  vinculo_repetido: "Esa persona ya consta como progenitor.",
  maximo_progenitores: `Ya tiene ${MAX_PROGENITORES} progenitores. Quita uno antes de añadir otro.`,
  ciclo: "No se puede añadir: esa persona es descendiente y se crearía un ciclo.",
};

function tieneQueSerMayor(progenitor: string, hijo: string): string {
  return `${progenitor} tiene que ser al menos ${EDAD_MINIMA_PROGENITOR} años mayor que ${hijo}.`;
}

/** El rechazo al editar, con los nombres guardados que devuelve el servidor (RF-35). */
export function mensajeDeVinculoIncompatible({ progenitor, hijo }: { progenitor: NombreGuardado; hijo: NombreGuardado }): string {
  return `La fecha de nacimiento no encaja: ${tieneQueSerMayor(nombreCompleto(progenitor), nombreCompleto(hijo))}`;
}

/** El servidor dice quiénes son: puede que ninguna sea la de la ficha abierta (004/RF-14). */
export function mensajeDeParejaEnLinea(pareja?: readonly NombreGuardado[]): string {
  const quienes = pareja?.map(nombreCompleto).join(" y ") ?? "dos personas";
  return `No se puede añadir: ${quienes} son pareja y quedarían como ascendiente y descendiente.`;
}

/** `progenitor` es el nombre de la persona elegida y `hijo`, el de la ficha: solo los usan los motivos que los nombran. */
export function mensajeDeRechazo(motivo: MotivoConTexto, progenitor = "La persona elegida", hijo = "su hijo"): string {
  if (motivo === "pareja_parentesco") return mensajeDeParejaEnLinea();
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

export const NOMBRES_DE_ROL: Record<Rol, string> = { propietario: "Propietario", editor: "Editor", lector: "Lector" };

export const MENSAJES_DE_NOMBRE_DE_ARBOL: Record<ErrorNombreArbol, string> = {
  obligatorio: "El nombre del árbol es obligatorio.",
  demasiado_largo: "El nombre no puede superar los 100 caracteres.",
};

export const SOLO_EL_PROPIETARIO = "Solo el Propietario puede cambiar el nombre del árbol.";

export function mensajeDeLimiteDeArboles(limite: number): string {
  const arboles = limite === 1 ? "árbol propio" : "árboles propios";
  return `Ya tienes ${limite} ${arboles}, que es el máximo por cuenta.`;
}
