const LETRAS = 26;

function letras(columna: number): string {
  const resto = (columna - 1) % LETRAS;
  const antes = (columna - 1 - resto) / LETRAS;
  return `${antes > 0 ? letras(antes) : ""}${String.fromCharCode(65 + resto)}`;
}

/** La celda de la hoja, como la nombra Excel. */
export const celdaDe = ({ columna, fila }: { columna: number; fila: number }) => `${letras(columna)}${fila}`;

function partes(celda: string) {
  const [, columna = "", fila = ""] = /^([A-Z]+)(\d+)$/.exec(celda) ?? [];
  return { columna, fila: Number(fila) };
}

/** «Fila 117, columna T»: cómo se le dice a una persona dónde está T117. */
export function dondeMirar(celda: string): string {
  const { columna, fila } = partes(celda);
  return `Fila ${fila}, columna ${columna}`;
}

/** Por fila y, dentro de ella, por columna (la Z va antes que la AA). */
export function porFilaYColumna(a: string, b: string): number {
  const [una, otra] = [partes(a), partes(b)];
  return una.fila - otra.fila || una.columna.length - otra.columna.length || una.columna.localeCompare(otra.columna);
}
