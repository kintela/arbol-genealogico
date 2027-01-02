import { esFechaParcial, type FechaParcial } from "@/features/arbol/domain/fecha-parcial";

/** Una fecha leída. `dudosa` lleva el texto original cuando no se puede interpretar (RF-5). */
export type Lectura = { readonly fecha: FechaParcial | null; readonly dudosa?: string };

const desconocido = (parte: string) => parte === "" || parte === "00";

/** Día, mes y año, rellenando por la izquierda lo que no se ha escrito (RF-4 y RF-38). */
function enTresPartes(texto: string): string[] {
  // Un solo espacio y ninguno junto a los separadores; los puntos del final sobran
  const partes = texto
    .trim()
    .replace(/\s+/g, " ")
    .replace(/ ?([-./]) ?/g, "$1")
    .replace(/(?<!\.)\.+$/, "")
    .split(/[-./ ]/);
  while (partes.length > 1 && partes[0] === "" && (partes.length > 3 || partes.length === 2)) partes.shift();
  return [...Array<string>(Math.max(0, 3 - partes.length)).fill(""), ...partes];
}

/** La fecha en el formato de la aplicación, o `null` si lo escrito no basta para saberla. */
function componer(partes: readonly string[]): string | null {
  const [dia = "", mes = "", anio = ""] = partes;
  const bienEscrita = partes.length === 3 && /^\d{4}$/.test(anio) && [dia, mes].every((p) => /^\d{0,2}$/.test(p));
  if (!bienEscrita || (desconocido(mes) && !desconocido(dia))) return null;
  if (desconocido(mes)) return anio;
  const anioYMes = `${anio}-${mes.padStart(2, "0")}`;
  return desconocido(dia) ? anioYMes : `${anioYMes}-${dia.padStart(2, "0")}`;
}

export function leerFechaEscrita(texto: string): Lectura {
  if (/^[-.\s]*$/.test(texto)) return { fecha: null };
  const fecha = componer(enTresPartes(texto));
  return fecha !== null && esFechaParcial(fecha) ? { fecha } : { fecha: null, dudosa: texto.trim() };
}

const MARCA_NACIMIENTO = /^\s*n\s*(?:\/\s*\.?|\.\s*\/)?/i;
const MARCA_DEFUNCION = /\+\s*(?:\/\s*\.?|\.\s*\/)?/;

/** Lo que el Excel junta en un texto: «n/.» el nacimiento y «+» la defunción (RF-4 y RF-34). */
export function separarVida(texto: string): { nacimiento: Lectura; defuncion: Lectura; fallecido: boolean } {
  const [antes = "", ...despues] = texto.split(MARCA_DEFUNCION);
  return {
    nacimiento: leerFechaEscrita(antes.replace(MARCA_NACIMIENTO, "")),
    defuncion: leerFechaEscrita(despues.join("+")),
    fallecido: despues.length > 0,
  };
}

/** El contenido de una celda: texto, o un número con o sin formato de fecha. */
export type Valor = string | { readonly numero: number; readonly formatoFecha: boolean };

const ORIGEN_DE_EXCEL = Date.UTC(1899, 11, 30);
const MS_POR_DIA = 86_400_000;
// Excel cuenta un 29-02-1900 que no existió: hasta ese número, la cuenta no es fiable
const PRIMER_DIA_FIABLE = 61;

const deCuatroCifras = (numero: number) => /^\d{4}$/.test(String(numero));

function fechaDeNumero({ numero, formatoFecha }: Exclude<Valor, string>): string | null {
  if (!formatoFecha) return deCuatroCifras(numero) ? String(numero) : null;
  // Cuatro cifras con formato de fecha puede ser un año en una celda mal formateada: no se adivina
  if (deCuatroCifras(numero) || !Number.isInteger(numero) || numero < PRIMER_DIA_FIABLE) return null;
  return deSerie(numero);
}

const deSerie = (numero: number) =>
  new Date(ORIGEN_DE_EXCEL + numero * MS_POR_DIA).toISOString().slice(0, "AAAA-MM-DD".length);

/** Bajo una anotación de pareja, cuatro cifras con formato de fecha son el número de serie de una fecha. */
export function leerFechaDeAnotacion(valor: Valor): Lectura {
  const esSerie = typeof valor !== "string" && valor.formatoFecha && deCuatroCifras(valor.numero);
  return esSerie ? { fecha: deSerie(valor.numero) as FechaParcial } : leerValor(valor);
}

export function leerValor(valor: Valor): Lectura {
  if (typeof valor === "string") return leerFechaEscrita(valor);
  const fecha = fechaDeNumero(valor);
  return fecha !== null && esFechaParcial(fecha) ? { fecha } : { fecha: null, dudosa: String(valor.numero) };
}
