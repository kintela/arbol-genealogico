import { describe, expect, it } from "vitest";
import { leerFechaDeAnotacion, leerFechaEscrita, leerValor, separarVida } from "../../../../scripts/importar-excel/fechas.ts";

describe("leerFechaEscrita", () => {
  it.each(["12-03-1867", "12/03/1867", "12.03.1867."])("lee %s como día, mes y año", (texto) => {
    expect(leerFechaEscrita(texto)).toEqual({ fecha: "1867-03-12" });
  });
});

describe("00 y datos que faltan", () => {
  it.each([
    ["00.00.1867", "1867"],
    ["00-00-1867", "1867"],
    ["-.00-00-1867", "1867"],
    ["00-03-1867", "1867-03"],
    ["-03-1867", "1867-03"],
    ["03-1867", "1867-03"],
    ["1867", "1867"],
    ["- 12-03-1867", "1867-03-12"],
    ["5-3-1867", "1867-03-05"],
  ])("%s es %s", (texto, fecha) => {
    expect(leerFechaEscrita(texto)).toEqual({ fecha });
  });

  it.each(["", "-", "- .", "  "])("«%s» es no tener fecha, sin duda", (texto) => {
    expect(leerFechaEscrita(texto)).toEqual({ fecha: null });
  });
});

describe("fechas dudosas (RF-5)", () => {
  it.each([
    "12-03-67",
    "12-03-18675",
    "12-03-",
    "30-02-1867",
    "12-00-1867",
    "12--1867",
    "12-03",
    "15-1867",
    "1-2-3-1867",
    "hacia 1867",
    "marzo de 1867",
    "0000",
    "123-03-1867",
  ])("no adivina «%s» y conserva el texto", (texto) => {
    expect(leerFechaEscrita(texto)).toEqual({ fecha: null, dudosa: texto });
  });
});

describe("nacimiento y defunción en un mismo texto", () => {
  it.each([
    ["12-03-1867 + 05-11-1940", "1867-03-12", "1940-11-05"],
    ["12-03-1867 +/.05-11-1940", "1867-03-12", "1940-11-05"],
    ["n/.12-03-1867 +/. 05-11-1940", "1867-03-12", "1940-11-05"],
    ["n./ 12-03-1867", "1867-03-12", null],
    ["n/-12-03-1867", "1867-03-12", null],
    ["+/.05-11-1940", null, "1940-11-05"],
    ["n/.", null, null],
  ])("«%s»", (texto, nacimiento, defuncion) => {
    const vida = separarVida(texto);
    expect([vida.nacimiento, vida.defuncion]).toEqual([{ fecha: nacimiento }, { fecha: defuncion }]);
  });

  it.each([
    ["n/. +/.", true],
    ["n/.1867", false],
    ["n/.1867 +/.1940", true],
  ])("«%s»: fallecido %s", (texto, fallecido) => {
    expect(separarVida(texto).fallecido).toBe(fallecido);
  });
});

describe("celdas numéricas", () => {
  it.each([
    [{ numero: 18388, formatoFecha: true }, { fecha: "1950-05-05" }],
    [{ numero: 1867, formatoFecha: false }, { fecha: "1867" }],
    [{ numero: 1867, formatoFecha: true }, { fecha: null, dudosa: "1867" }],
    [{ numero: 18388, formatoFecha: false }, { fecha: null, dudosa: "18388" }],
    [{ numero: 73, formatoFecha: false }, { fecha: null, dudosa: "73" }],
    [{ numero: 12, formatoFecha: true }, { fecha: null, dudosa: "12" }],
    [{ numero: 18388.5, formatoFecha: true }, { fecha: null, dudosa: "18388.5" }],
  ])("%j", (valor, lectura) => {
    expect(leerValor(valor)).toEqual(lectura);
  });

  it("un texto se lee como fecha escrita", () => {
    expect(leerValor("12-03-1867")).toEqual({ fecha: "1867-03-12" });
  });
});

describe("puntos sueltos detrás de la fecha", () => {
  it.each(["1867 .", "1867 . ."])("«%s» es 1867", (texto) => {
    expect(leerFechaEscrita(texto)).toEqual({ fecha: "1867" });
  });
});

describe("el texto de una fecha dudosa", () => {
  it("se cita sin los espacios de alrededor", () => {
    expect(leerFechaEscrita(" 12-03-67 ")).toEqual({ fecha: null, dudosa: "12-03-67" });
  });
});

describe("la fecha de una anotación de pareja", () => {
  it("cuatro cifras con formato de fecha son el número de serie de Excel", () => {
    expect(leerFechaDeAnotacion({ numero: 1867, formatoFecha: true })).toEqual({ fecha: "1905-02-09" });
  });

  it("sin formato de fecha siguen siendo un año", () => {
    expect(leerFechaDeAnotacion({ numero: 1867, formatoFecha: false })).toEqual({ fecha: "1867" });
  });
});
