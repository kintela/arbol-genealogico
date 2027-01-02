// Una hoja ya leída, con datos inventados, para probar lo que viene después del lector.
import type { FilaListado, Hoja, Punto } from "../../scripts/importar-excel/hoja.ts";

export const en = (columna: number, fila: number): Punto => ({ columna, fila, dx: 0, dy: 0 });

export const ficha = (columna: number, fila: number, ...lineas: string[]): Hoja["fichas"][number] => ({
  desde: en(columna, fila),
  hasta: en(columna + 1, fila + 6),
  lineas,
  color: null,
});

export const filaListado = (fila: number, datos: Partial<FilaListado> = {}): FilaListado => ({
  fila,
  nombre: "Juan",
  apellidos: "",
  nacimiento: "",
  defuncion: "",
  papel: "",
  columna: 3,
  filaAnclaje: 10,
  ...datos,
});

export const hoja = (contenido: Partial<Hoja> = {}): Hoja => ({
  fichas: [],
  recuadros: [],
  lineas: [],
  llaves: [],
  celdas: [],
  listado: [],
  separador: null,
  desconocidas: [],
  ...contenido,
});

/** Una línea vertical con punta en los dos extremos, como las que unen una pareja. */
export const linea = (
  columna: number,
  desde: number,
  hasta: number,
  color = "FF0000",
): Hoja["lineas"][number] => ({
  inicio: en(columna, desde),
  fin: en(columna, hasta),
  puntaInicio: true,
  puntaFin: true,
  color,
});

/** Una llave de una sola columna de ancho, como las del dibujo, con la punta a la izquierda. */
export const llave = (columna: number, desde: number, hasta: number): Hoja["llaves"][number] => ({
  desde: en(columna, desde),
  hasta: en(columna, hasta),
});

/** Una flecha con una sola punta, al final. */
export const flecha = (
  [columna, fila]: readonly [number, number],
  [aColumna, aFila]: readonly [number, number],
  color = "FF0000",
): Hoja["lineas"][number] => ({
  inicio: en(columna, fila),
  fin: en(aColumna, aFila),
  puntaInicio: false,
  puntaFin: true,
  color,
});
