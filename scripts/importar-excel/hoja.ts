import { JSDOM } from "jsdom";
import { ErrorDeImportacion } from "./errores";
import type { Valor } from "./fechas";
import type { PartesXlsx } from "./leer-xlsx";

/** Una posición de la hoja: columna y fila desde 1, como en Excel, y el desplazamiento dentro de la celda. */
export type Punto = { readonly columna: number; readonly fila: number; readonly dx: number; readonly dy: number };
export type Caja = { readonly desde: Punto; readonly hasta: Punto };
type Color = "granate" | "negro" | null;
export type Ficha = Caja & { readonly lineas: readonly string[]; readonly color: Color };
type Linea = {
  readonly inicio: Punto;
  readonly fin: Punto;
  readonly puntaInicio: boolean;
  readonly puntaFin: boolean;
  readonly color: string | null;
};

export type Celda = { readonly columna: number; readonly fila: number; readonly valor: Valor };
export type FilaListado = {
  readonly fila: number;
  readonly nombre: string;
  readonly apellidos: string;
  readonly nacimiento: Valor;
  readonly defuncion: Valor;
  readonly papel: string;
  /** Dónde está su ficha en el dibujo. */
  readonly columna: number;
  readonly filaAnclaje: number;
};

// Formatos de fecha que Excel trae de serie
const FORMATOS_DE_FECHA = new Set([14, 15, 16, 17, 22]);
const COLUMNAS_DEL_LISTADO = {
  A: "Nombre",
  B: "Apellidos",
  C: "Nacimiento",
  D: "Fallecimiento",
  E: "Papel",
  G: "Generación (columna)",
  H: "Fila de anclaje",
} as const;
const LETRAS = 26;

const LINEAS = new Set(["line", "straightConnector1"]);
const LLAVES = new Set(["leftBrace", "rightBrace"]);

const COLORES: Readonly<Record<string, Color>> = { "800000": "granate", "000000": "negro" };

// Por nombre local: el prefijo de cada espacio de nombres lo elige quien escribe el fichero
// Se recorre a mano: las colecciones «vivas» de jsdom tardan minutos con una hoja de este tamaño
function* descendientes(nodo: Document | Element): Generator<Element> {
  for (let hijo = nodo.firstElementChild; hijo; hijo = hijo.nextElementSibling) {
    yield hijo;
    yield* descendientes(hijo);
  }
}

const todos = (nodo: Document | Element, nombre: string) =>
  Array.from(descendientes(nodo)).filter((n) => n.localName === nombre);

function primero(nodo: Document | Element, nombre: string): Element | undefined {
  for (const n of descendientes(nodo)) if (n.localName === nombre) return n;
  return undefined;
}
const textoDe = (nodo: Document | Element, nombre: string) => primero(nodo, nombre)?.textContent ?? "";

function punto(ancla: Element, extremo: "from" | "to"): Punto {
  const nodo = primero(ancla, extremo) ?? ancla;
  const numero = (nombre: string) => Number(textoDe(nodo, nombre));
  return { columna: numero("col") + 1, fila: numero("row") + 1, dx: numero("colOff"), dy: numero("rowOff") };
}

function trozo(nodo: Element): string {
  if (nodo.localName === "br") return "\n";
  return nodo.localName === "t" ? (nodo.textContent ?? "") : "";
}

function lineasDeTexto(forma: Element): string[] {
  return todos(forma, "p").flatMap((parrafo) => {
    const texto = Array.from(descendientes(parrafo), trozo).join("");
    return texto.split("\n").filter((linea) => linea.trim() !== "");
  });
}

function colorDelNombre(forma: Element): Color {
  const conTexto = todos(forma, "r").find((r) => textoDe(r, "t").trim() !== "");
  const color = conTexto && primero(conTexto, "srgbClr")?.getAttribute("val");
  return COLORES[color ?? ""] ?? null;
}

const geometria = (ancla: Element) =>
  primero(ancla, "grpSp") ? "grupo" : (primero(ancla, "prstGeom")?.getAttribute("prst") ?? "sin geometría");

const caja = (ancla: Element): Caja => ({ desde: punto(ancla, "from"), hasta: punto(ancla, "to") });

function conPunta(ancla: Element, extremo: "headEnd" | "tailEnd") {
  const tipo = primero(ancla, extremo)?.getAttribute("type");
  return Boolean(tipo) && tipo !== "none";
}

/** La línea va de una esquina de su caja a la otra; los volteos dicen de cuál a cuál. */
function linea(ancla: Element): Linea {
  const { desde, hasta } = caja(ancla);
  const giro = primero(ancla, "xfrm");
  const volteada = (eje: "flipH" | "flipV") => giro?.getAttribute(eje) === "1";
  const extremo = (esFin: boolean): Punto => {
    const horizontal = volteada("flipH") === esFin ? desde : hasta;
    const vertical = volteada("flipV") === esFin ? desde : hasta;
    return { columna: horizontal.columna, dx: horizontal.dx, fila: vertical.fila, dy: vertical.dy };
  };
  const trazo = primero(ancla, "ln");
  return {
    inicio: extremo(false),
    fin: extremo(true),
    puntaInicio: conPunta(ancla, "headEnd"),
    puntaFin: conPunta(ancla, "tailEnd"),
    color: (trazo && primero(trazo, "srgbClr")?.getAttribute("val")) ?? null,
  };
}

function leerDibujo(dibujo: Document) {
  const anclas = todos(dibujo, "twoCellAnchor").map((ancla) => ({ ancla, forma: geometria(ancla) }));
  const de = (condicion: (forma: string) => boolean) => anclas.filter((a) => condicion(a.forma)).map((a) => a.ancla);
  const conocida = (forma: string) =>
    forma === "verticalScroll" || forma === "leftRightArrow" || LINEAS.has(forma) || LLAVES.has(forma);
  const pergaminos = de((forma) => forma === "verticalScroll").map((ancla): Ficha => ({
    ...caja(ancla),
    lineas: lineasDeTexto(ancla),
    color: colorDelNombre(ancla),
  }));
  const separadores = de((forma) => forma === "leftRightArrow").map((ancla) => punto(ancla, "from").fila);
  return {
    fichas: pergaminos.filter((p) => p.lineas.length > 0),
    recuadros: pergaminos.filter((p) => p.lineas.length === 0).map(({ desde, hasta }): Caja => ({ desde, hasta })),
    lineas: de((forma) => LINEAS.has(forma)).map(linea),
    llaves: de((forma) => LLAVES.has(forma)).map(caja),
    separador: separadores.length > 0 ? Math.min(...separadores) : null,
    desconocidas: de((forma) => !conocida(forma)).map(caja),
  };
}

function estilosDeFecha(estilos: Document): boolean[] {
  const propios = new Set(
    todos(estilos, "numFmt")
      // Fuera los corchetes, los literales y los escapados, una «d» o una «y» solo pueden ser día o año
      .filter((f) => /[dy]/i.test((f.getAttribute("formatCode") ?? "").replace(/\[[^[\]]*\]|"[^"]*"|\\./g, "")))
      .map((f) => Number(f.getAttribute("numFmtId"))),
  );
  const cellXfs = primero(estilos, "cellXfs");
  return (cellXfs ? todos(cellXfs, "xf") : []).map((xf) => {
    const id = Number(xf.getAttribute("numFmtId"));
    return FORMATOS_DE_FECHA.has(id) || propios.has(id);
  });
}

type Libro = { readonly compartidos: readonly string[]; readonly esFecha: readonly boolean[] };

function referencia(ref: string) {
  const [, letras = "", fila = ""] = /^([A-Z]+)(\d+)$/.exec(ref) ?? [];
  const columna = Array.from(letras).reduce((total, letra) => total * LETRAS + letra.charCodeAt(0) - 64, 0);
  return { columna, fila: Number(fila), letras };
}

const textoCompleto = (nodo: Element) => todos(nodo, "t").map((t) => t.textContent).join("");

function valorDe(celda: Element, libro: Libro): Valor {
  const tipo = celda.getAttribute("t");
  if (tipo === "inlineStr") return textoCompleto(celda);
  const crudo = textoDe(celda, "v");
  if (tipo === "s") return libro.compartidos[Number(crudo)] ?? "";
  if (tipo && tipo !== "n") return crudo;
  return crudo === "" ? "" : { numero: Number(crudo), formatoFecha: libro.esFecha[Number(celda.getAttribute("s"))] ?? false };
}

function leerCeldas(hoja: Document, libro: Libro) {
  return todos(hoja, "c")
    .map((celda) => ({ ...referencia(celda.getAttribute("r") ?? ""), valor: valorDe(celda, libro) }))
    .filter(({ valor }) => valor !== "");
}

function leerListado(hoja: Document, libro: Libro): FilaListado[] {
  const filas = new Map<number, Map<string, Valor>>();
  for (const { fila, letras, valor } of leerCeldas(hoja, libro)) {
    filas.set(fila, (filas.get(fila) ?? new Map<string, Valor>()).set(letras, valor));
  }
  const cabecera = filas.get(1);
  if (!Object.entries(COLUMNAS_DEL_LISTADO).every(([letra, titulo]) => cabecera?.get(letra) === titulo)) {
    throw new ErrorDeImportacion("El listado no tiene las columnas esperadas.");
  }
  filas.delete(1);
  return Array.from(filas, ([fila, celdas]) => {
    const valor = (letra: string) => celdas.get(letra) ?? "";
    const texto = (letra: string) => {
      const v = valor(letra);
      return (typeof v === "string" ? v : String(v.numero)).trim();
    };
    return {
      fila,
      nombre: texto("A"),
      apellidos: texto("B"),
      nacimiento: valor("C"),
      defuncion: valor("D"),
      papel: texto("E"),
      columna: Number(texto("G")),
      filaAnclaje: Number(texto("H")),
    };
  });
}

export function leerHoja(partes: PartesXlsx) {
  const parser = new new JSDOM("").window.DOMParser();
  const xml = (texto: string) => parser.parseFromString(texto || "<vacio/>", "application/xml");
  const libro = {
    compartidos: todos(xml(partes.textos), "si").map(textoCompleto),
    esFecha: estilosDeFecha(xml(partes.estilos)),
  };
  return {
    ...leerDibujo(xml(partes.dibujo)),
    celdas: leerCeldas(xml(partes.celdas), libro).map(({ columna, fila, valor }): Celda => ({ columna, fila, valor })),
    listado: leerListado(xml(partes.listado), libro),
  };
}

export type Hoja = ReturnType<typeof leerHoja>;
