// Constructor del Excel de prueba: genera las partes XML de un .xlsx y lo empaqueta. Todos los datos son inventados.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import path from "node:path";

/** Posición en la hoja, empezando en 1, como en Excel: [columna, fila]. */
type Posicion = readonly [columna: number, fila: number];
type Tramo = { readonly desde: Posicion; readonly hasta: Posicion };

export type ExcelFicticio = {
  readonly fichas?: readonly { readonly en: Posicion; readonly parrafos: readonly string[]; readonly color?: string }[];
  readonly recuadros?: readonly Posicion[];
  readonly lineas?: readonly (Tramo & {
    readonly flipH?: boolean;
    readonly flipV?: boolean;
    readonly puntas?: "fin" | "ambas";
    readonly color?: string;
  })[];
  readonly llaves?: readonly Tramo[];
  /** Fila de la flecha doble que separa la cabecera (leyenda e índice) del árbol. */
  readonly separador?: number;
  readonly formas?: readonly (Tramo & { readonly geometria: string })[];
  readonly celdas?: readonly { readonly ref: string; readonly valor: string | number; readonly fecha?: boolean }[];
  readonly listado?: readonly {
    readonly nombre: string;
    readonly apellidos?: string;
    readonly nacimiento?: string;
    readonly defuncion?: string;
    readonly papel?: string;
    readonly en: Posicion;
  }[];
};

const CABECERA = [
  "Nombre", "Apellidos", "Nacimiento", "Fallecimiento", "Papel", "Rama",
  "Generación (columna)", "Fila de anclaje", "Texto original",
];
const COLUMNAS = "ABCDEFGHI";

const escapar = (texto: string) => texto.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

const punto = (etiqueta: string, [columna, fila]: Posicion) =>
  `<xdr:${etiqueta}><xdr:col>${columna - 1}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${fila - 1}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:${etiqueta}>`;

const ancla = ({ desde, hasta }: Tramo, forma: string) =>
  `<xdr:twoCellAnchor>${punto("from", desde)}${punto("to", hasta)}${forma}<xdr:clientData/></xdr:twoCellAnchor>`;

type Forma = { geometria: string; giro?: string; linea?: string; parrafos?: readonly string[]; color?: string };

function forma({ geometria, giro = "", linea = "", parrafos = [], color }: Forma) {
  const relleno = color ? `<a:solidFill><a:srgbClr val="${color}"/></a:solidFill>` : "";
  const texto = parrafos
    .map((p) => `<a:p><a:r><a:rPr>${relleno}</a:rPr><a:t>${escapar(p)}</a:t></a:r></a:p>`)
    .join("");
  return `<xdr:sp><xdr:spPr><a:xfrm${giro}/><a:prstGeom prst="${geometria}"/><a:ln>${linea}</a:ln></xdr:spPr><xdr:txBody><a:bodyPr/>${texto || "<a:p/>"}</xdr:txBody></xdr:sp>`;
}

const cajaDeFicha = ([columna, fila]: Posicion): Tramo => ({ desde: [columna, fila], hasta: [columna + 1, fila + 6] });

function dibujo(excel: ExcelFicticio) {
  const { fichas = [], recuadros = [], lineas = [], llaves = [], formas = [], separador } = excel;
  const punta = '<a:tailEnd type="triangle"/>';
  const anclas = [
    ...fichas.map(({ en, parrafos, color }) => ancla(cajaDeFicha(en), forma({ geometria: "verticalScroll", parrafos, color }))),
    ...recuadros.map((en) => ancla(cajaDeFicha(en), forma({ geometria: "verticalScroll" }))),
    ...lineas.map((l) => {
      const giro = `${l.flipH ? ' flipH="1"' : ""}${l.flipV ? ' flipV="1"' : ""}`;
      const color = `<a:solidFill><a:srgbClr val="${l.color ?? "FF0000"}"/></a:solidFill>`;
      const puntas = l.puntas === "ambas" ? `<a:headEnd type="triangle"/>${punta}` : punta;
      return ancla(l, forma({ geometria: "line", giro, linea: color + puntas }));
    }),
    ...llaves.map((llave) => ancla(llave, forma({ geometria: "leftBrace" }))),
    ...formas.map((f) => ancla(f, forma({ geometria: f.geometria }))),
    ...(separador ? [ancla({ desde: [1, separador], hasta: [30, separador] }, forma({ geometria: "leftRightArrow" }))] : []),
  ];
  return `<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">${anclas.join("")}</xdr:wsDr>`;
}

const hojaXml = (celdas: readonly string[]) =>
  `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row>${celdas.join("")}</row></sheetData></worksheet>`;

const enLinea = (ref: string, texto: string) => `<c r="${ref}" t="inlineStr"><is><t>${escapar(texto)}</t></is></c>`;

function listado({ listado: filas = [] }: ExcelFicticio) {
  const celdas = CABECERA.map((titulo, i) => enLinea(`${COLUMNAS[i]}1`, titulo));
  filas.forEach((p, i) => {
    const fila = i + 2;
    const textos = [p.nombre, p.apellidos, p.nacimiento, p.defuncion, p.papel];
    celdas.push(...textos.flatMap((t, c) => (t ? [enLinea(`${COLUMNAS[c]}${fila}`, t)] : [])));
    celdas.push(`<c r="G${fila}"><v>${p.en[0]}</v></c>`, `<c r="H${fila}"><v>${p.en[1]}</v></c>`);
  });
  return hojaXml(celdas);
}

/** Las partes de un .xlsx que lee el script, como texto XML. */
export function partesDelExcel(excel: ExcelFicticio) {
  const compartidos: string[] = [];
  const celdas = (excel.celdas ?? []).map(({ ref, valor, fecha }) => {
    const estilo = fecha ? ' s="1"' : "";
    if (typeof valor === "number") return `<c r="${ref}"${estilo}><v>${valor}</v></c>`;
    compartidos.push(`<si><t>${escapar(valor)}</t></si>`);
    return `<c r="${ref}" t="s"><v>${compartidos.length - 1}</v></c>`;
  });
  const espacio = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  return {
    "xl/sharedStrings.xml": `<sst ${espacio}>${compartidos.join("")}</sst>`,
    "xl/styles.xml": `<styleSheet ${espacio}><numFmts><numFmt numFmtId="166" formatCode="dd/mm/yyyy;@"/></numFmts><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="166"/><xf numFmtId="3"/></cellXfs></styleSheet>`,
    "xl/worksheets/sheet1.xml": hojaXml(celdas),
    "xl/worksheets/sheet2.xml": listado(excel),
    "xl/drawings/drawing1.xml": dibujo(excel),
  };
}

/** Empaqueta las partes en un .xlsx dentro de `carpeta` y devuelve su ruta. */
export function empaquetar(partes: Readonly<Record<string, string>>, carpeta: string): string {
  const origen = mkdtempSync(path.join(carpeta, "partes-"));
  for (const [nombre, contenido] of Object.entries(partes)) {
    mkdirSync(path.dirname(path.join(origen, nombre)), { recursive: true });
    writeFileSync(path.join(origen, nombre), contenido);
  }
  const destino = `${origen}.xlsx`;
  execFileSync("/usr/bin/zip", ["-q", "-r", destino, "."], { cwd: origen });
  return destino;
}
