/**
 * Es un tipo "marcado" (branded type): un string normal al que se le pega una etiqueta invisible para que TypeScript lo trate como un tipo distinto.
 * Por partes:
  * - string & { ... }: es un string y además tiene esa propiedad.
  * - readonly __fechaParcial: la propiedad es solo una etiqueta. No existe en tiempo de ejecución; sigue siendo un string normal.
  * - unique symbol: hace que la etiqueta sea única, así ningún otro tipo puede coincidir por casualidad.
*  
* Para qué sirve: que no puedas pasar un string cualquiera donde se espera una fecha parcial (por ejemplo "1950" o "1950-03", sin día).
* 
* Es el objeto de valor "fecha parcial" del dominio. es un value object sin clase.
* Representa fechas de las que no siempre se conoce todo: "1950", "1950-03" o "1950-03-27". 
* En un árbol genealógico es lo normal ("nació en 1887", sin más).
 */
export type FechaParcial = string & { readonly __fechaParcial: unique symbol };

const FORMATO = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/;
const LARGO = 31;
const CORTO = 30; 
const FEBRERO = 28;
const FEBRERO_BISIESTO = 29;
const DIAS_POR_MES = [LARGO, FEBRERO, LARGO, CORTO, LARGO, CORTO, LARGO, LARGO, CORTO, LARGO, CORTO, LARGO];
const CADA_CUANTOS_BISIESTO = 4;
const CADA_CUANTOS_SIGLO_BISIESTO = 400;
const LARGO_ANIO = "AAAA".length;
const LARGO_FECHA = "AAAA-MM-DD".length;

function esBisiesto(anio: number): boolean {
  return (anio % CADA_CUANTOS_BISIESTO === 0 && anio % 100 !== 0) || anio % CADA_CUANTOS_SIGLO_BISIESTO === 0;
}

function diasDelMes(anio: number, mes: number): number {
  if (mes === 2 && esBisiesto(anio)) return FEBRERO_BISIESTO;
  return DIAS_POR_MES[mes - 1] ?? 0;
}

/**
 * Devuelve un boolean: true o false. 
 * 
 * Lo que añade texto is FechaParcial es un aviso para el compilador: si devuelve true, trata texto como FechaParcial a partir de ahí. 
 * 
 * Se llama type predicate (la función es un type guard).
 */

export function esFechaParcial(texto: string): texto is FechaParcial {
  const partes = FORMATO.exec(texto);
  if (!partes) return false;
  const [, anio, mes, dia] = partes;
  if (Number(anio) === 0) return false;
  if (mes === undefined) return true;
  const diasMaximos = diasDelMes(Number(anio), Number(mes));
  if (diasMaximos === 0) return false;
  return dia === undefined || (Number(dia) >= 1 && Number(dia) <= diasMaximos);
}

export function primerDia(fecha: FechaParcial): string {
  return `${fecha}-01-01`.slice(0, LARGO_FECHA);
}

export function ultimoDia(fecha: FechaParcial): string {
  const [anio, mes = "12", dia] = fecha.split("-");
  return `${anio}-${mes}-${dia ?? diasDelMes(Number(anio), Number(mes))}`;
}

export function anioDe(fecha: FechaParcial): number {
  return Number(fecha.slice(0, LARGO_ANIO));
}

export function esSeguroAnterior(a: FechaParcial, b: FechaParcial): boolean {
  return ultimoDia(a) < primerDia(b);
}

export function fechaEnMadrid(ahora: Date): FechaParcial {
  // El formato "en-CA" es AAAA-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(ahora) as FechaParcial;
}

export function primerDiaTrasAnios(fecha: FechaParcial, anios: number): string {
  const anio = anioDe(fecha) + anios;
  const anioIso = String(anio).padStart(LARGO_ANIO, "0");
  const mesYDia = primerDia(fecha).slice(LARGO_ANIO);
  if (mesYDia === "-02-29" && !esBisiesto(anio)) return `${anioIso}-03-01`;
  return `${anioIso}${mesYDia}`;
}

export type ErrorFecha = "no_valida" | "futura";

/** La fecha que se ha escrito en un campo, ya recortado. Vacío es que no se sabe. */
export function leerFecha(texto: string, hoy: FechaParcial): { fecha: FechaParcial | null; error?: ErrorFecha } {
  if (!texto) return { fecha: null };
  if (!esFechaParcial(texto)) return { fecha: null, error: "no_valida" };
  return esSeguroAnterior(hoy, texto) ? { fecha: texto, error: "futura" } : { fecha: texto };
}
