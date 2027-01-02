import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { leerHoja } from "../../../../scripts/importar-excel/hoja.ts";
import { leerXlsx } from "../../../../scripts/importar-excel/leer-xlsx.ts";
import { empaquetar, partesDelExcel, type ExcelFicticio } from "../../../utils/excel-ficticio.ts";

let carpeta: string;
beforeAll(() => {
  carpeta = mkdtempSync(path.join(tmpdir(), "xlsx-"));
});
afterAll(() => rmSync(carpeta, { recursive: true, force: true }));

const leer = (excel: ExcelFicticio) => leerHoja(leerXlsx(empaquetar(partesDelExcel(excel), carpeta)));
const en = (columna: number, fila: number) => ({ columna, fila, dx: 0, dy: 0 });

describe("leer una ficha", () => {
  it("lee sus líneas de texto, su posición y el color del nombre", () => {
    const hoja = leer({ fichas: [{ en: [3, 12], parrafos: ["Juan Robles", "n/.12-03-1867"], color: "800000" }] });
    expect(hoja.fichas).toEqual([
      { desde: en(3, 12), hasta: en(4, 18), lineas: ["Juan Robles", "n/.12-03-1867"], color: "granate" },
    ]);
  });

  it.each([
    ["000000", "negro"],
    ["FF0000", null],
    [undefined, null],
  ])("un nombre de color %s consta como %s", (color, esperado) => {
    const hoja = leer({ fichas: [{ en: [3, 12], parrafos: ["Marta Gil"], color }] });
    expect(hoja.fichas[0]?.color).toBe(esperado);
  });
});

describe("leer el resto de las formas", () => {
  it("separa los recuadros vacíos de las fichas", () => {
    const hoja = leer({ fichas: [{ en: [3, 12], parrafos: ["Juan"] }], recuadros: [[5, 20]] });
    expect([hoja.fichas.length, hoja.recuadros]).toEqual([1, [{ desde: en(5, 20), hasta: en(6, 26) }]]);
  });

  it("lee las líneas con su dirección, sus puntas y su color", () => {
    const hoja = leer({
      lineas: [
        { desde: [2, 10], hasta: [4, 12] },
        { desde: [2, 20], hasta: [4, 22], flipH: true, flipV: true, puntas: "ambas", color: "000000" },
      ],
    });
    expect(hoja.lineas).toEqual([
      { inicio: en(2, 10), fin: en(4, 12), puntaInicio: false, puntaFin: true, color: "FF0000" },
      { inicio: en(4, 22), fin: en(2, 20), puntaInicio: true, puntaFin: true, color: "000000" },
    ]);
  });

  it("lee las llaves, la fila que separa la cabecera y las formas que no reconoce", () => {
    const hoja = leer({
      llaves: [{ desde: [6, 30], hasta: [7, 50] }],
      separador: 8,
      formas: [{ desde: [9, 60], hasta: [10, 61], geometria: "heart" }],
    });
    expect([hoja.llaves, hoja.separador, hoja.desconocidas]).toEqual([
      [{ desde: en(6, 30), hasta: en(7, 50) }],
      8,
      [{ desde: en(9, 60), hasta: en(10, 61) }],
    ]);
  });

  it("sin flecha doble no hay cabecera", () => {
    expect(leer({}).separador).toBeNull();
  });
});

describe("leer las celdas y el listado", () => {
  it("lee textos y números, y sabe cuáles tienen formato de fecha", () => {
    const hoja = leer({
      celdas: [
        { ref: "B5", valor: "Casados el" },
        { ref: "AB120", valor: 18388, fecha: true },
        { ref: "C7", valor: 1867 },
      ],
    });
    expect(hoja.celdas).toEqual([
      { columna: 2, fila: 5, valor: "Casados el" },
      { columna: 28, fila: 120, valor: { numero: 18388, formatoFecha: true } },
      { columna: 3, fila: 7, valor: { numero: 1867, formatoFecha: false } },
    ]);
  });

  it.each([
    [2, true],
    [3, false],
    [9, false],
  ])("con el estilo %i, formato de fecha: %s", (estilo, formatoFecha) => {
    const partes = partesDelExcel({});
    partes["xl/worksheets/sheet1.xml"] = partes["xl/worksheets/sheet1.xml"].replace(
      "<row></row>",
      `<row><c r="A1" s="${estilo}"><v>9000</v></c></row>`,
    );
    expect(leerHoja(leerXlsx(empaquetar(partes, carpeta))).celdas[0]?.valor).toEqual({ numero: 9000, formatoFecha });
  });

  it("lee cada fila del listado con su referencia y su anclaje", () => {
    const hoja = leer({
      listado: [
        { nombre: "Juan", apellidos: "Robles", nacimiento: "12-03-1867", papel: "Familiar directo", en: [3, 12] },
        { nombre: "Marta", defuncion: "1940", en: [3, 20] },
      ],
    });
    expect(hoja.listado).toEqual([
      { fila: 2, nombre: "Juan", apellidos: "Robles", nacimiento: "12-03-1867", defuncion: "", papel: "Familiar directo", columna: 3, filaAnclaje: 12 },
      { fila: 3, nombre: "Marta", apellidos: "", nacimiento: "", defuncion: "1940", papel: "", columna: 3, filaAnclaje: 20 },
    ]);
  });
});

describe("ficheros que no sirven", () => {
  const fallo = (ruta: string) => () => leerHoja(leerXlsx(ruta));

  it("un fichero que no es un Excel", () => {
    const ruta = path.join(carpeta, "texto.xlsx");
    writeFileSync(ruta, "no soy un zip");
    expect(fallo(ruta)).toThrow("El fichero no es un Excel.");
  });

  it.each([
    ["xl/worksheets/sheet1.xml", "Falta la pestaña del dibujo."],
    ["xl/worksheets/sheet2.xml", "Falta la pestaña del listado."],
    ["xl/drawings/drawing1.xml", "La primera pestaña no tiene dibujo."],
  ])("sin %s", (parte, mensaje) => {
    const partes: Record<string, string> = partesDelExcel({});
    delete partes[parte];
    expect(fallo(empaquetar(partes, carpeta))).toThrow(mensaje);
  });

  it("un Excel sin textos compartidos ni estilos se lee igual", () => {
    const partes: Record<string, string> = partesDelExcel({ celdas: [{ ref: "A1", valor: 7 }] });
    delete partes["xl/sharedStrings.xml"];
    delete partes["xl/styles.xml"];
    expect(leerHoja(leerXlsx(empaquetar(partes, carpeta))).celdas).toHaveLength(1);
  });

  it("un listado con otra cabecera", () => {
    const partes = partesDelExcel({});
    partes["xl/worksheets/sheet2.xml"] = partes["xl/worksheets/sheet2.xml"].replace("Fila de anclaje", "Otra");
    expect(fallo(empaquetar(partes, carpeta))).toThrow("El listado no tiene las columnas esperadas.");
  });
});
