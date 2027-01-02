import { leerValor, separarVida, type Valor } from "./fechas";
import type { Celda, Hoja } from "./hoja";
import { celdaDe } from "./posiciones";
import type { Duda } from "./tipos";

export type TipoDeAnotacion = "casados" | "separados" | "pareja" | "por poderes";

// Las de la tabla de RF-8; «por poderes» acompaña a las de casados
const ANOTACIONES: ReadonlyMap<string, TipoDeAnotacion> = new Map([
  ["casados el", "casados"],
  ["casado el", "casados"],
  ["casados", "casados"],
  ["casados civil", "casados"],
  ["boda civil", "casados"],
  ["por poderes", "por poderes"],
  ["separados", "separados"],
  ["separado", "separados"],
  ["saparado", "separados"],
  ["pareja", "pareja"],
]);

export function tipoDeAnotacion(valor: Valor): TipoDeAnotacion | undefined {
  return typeof valor === "string" ? ANOTACIONES.get(valor.trim().toLocaleLowerCase("es")) : undefined;
}

// Solo cifras y separadores, quizá tras la marca de nacimiento
const PARECE_FECHA = /^(?:n\s*(?:\.\s*)?\/)?[-.\s\d/+]*$/i;

type Clase = "anotaciones" | "fechas" | "sinClasificar";

function claseDe(valor: Valor): Clase {
  if (typeof valor !== "string") return "fechas";
  if (tipoDeAnotacion(valor)) return "anotaciones";
  return PARECE_FECHA.test(valor.trim()) ? "fechas" : "sinClasificar";
}

function esDudosa(valor: Valor): boolean {
  if (typeof valor !== "string") return Boolean(leerValor(valor).dudosa);
  const { nacimiento, defuncion } = separarVida(valor);
  return Boolean(nacimiento.dudosa ?? defuncion.dudosa);
}

function dudaDe({ valor, ...celda }: Celda): Duda[] {
  const clase = claseDe(valor);
  const posicion = celdaDe(celda);
  const pone = `La celda pone «${typeof valor === "string" ? valor : valor.numero}»`;
  if (clase === "sinClasificar") {
    const detalle = `${pone} y no se sabe qué es. ¿Es una persona, una anotación o se ignora?`;
    return [{ clave: `texto:C:${posicion}`, motivo: "texto sin clasificar", posicion, detalle }];
  }
  if (clase === "fechas" && esDudosa(valor)) {
    const detalle = `${pone} y no se entiende como fecha. ¿Qué fecha es?`;
    return [{ clave: `fecha:C:${posicion}`, motivo: "fecha", posicion, detalle }];
  }
  return [];
}

/** Qué es cada celda del dibujo. La cabecera (leyenda e índice) no son personas ni anotaciones (RF-33). */
export function clasificarCeldas(hoja: Hoja) {
  const enCabecera = ({ fila }: Celda) => hoja.separador !== null && fila < hoja.separador;
  const delArbol = hoja.celdas.filter((celda) => !enCabecera(celda));
  const de = (clase: Clase) => delArbol.filter(({ valor }) => claseDe(valor) === clase).map(celdaDe);
  return {
    ignoradas: hoja.celdas.filter(enCabecera).map(celdaDe),
    anotaciones: de("anotaciones"),
    fechas: de("fechas"),
    /** Lo que no es anotación ni fecha: puede haber personas (RF-32). */
    sueltas: delArbol.filter(({ valor }) => claseDe(valor) === "sinClasificar"),
    dudas: delArbol.flatMap(dudaDe),
  };
}
