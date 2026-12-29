import { describe, expect, it } from "vitest";
import { anioDe, esFechaParcial, esSeguroAnterior, fechaEnMadrid, primerDia, primerDiaTrasAnios, ultimoDia, type FechaParcial } from "@/features/arbol/domain/fecha-parcial";

function fecha(texto: string): FechaParcial {
  if (!esFechaParcial(texto)) throw new Error(`fecha no válida en el test: ${texto}`);
  return texto;
}

describe("esFechaParcial", () => {
  it("admite una fecha con solo año", () => {
    expect(esFechaParcial("1867")).toBe(true);
  });

  it.each(["1867-03", "1867-03-12"])("admite %s", (texto) => {
    expect(esFechaParcial(texto)).toBe(true);
  });
});

describe("esFechaParcial: formatos y fechas que no existen", () => {
  it.each(["marzo 1867", "1867-3", "", "1867-13", "1867-00", "1867-04-31", "1867-03-00"])("rechaza «%s»", (texto) => {
    expect(esFechaParcial(texto)).toBe(false);
  });
});

describe("esFechaParcial: año mínimo", () => {
  it("rechaza el año 0000", () => {
    expect(esFechaParcial("0000")).toBe(false);
  });

  it("admite el año 0001", () => {
    expect(esFechaParcial("0001")).toBe(true);
  });
});

describe("esFechaParcial: 29 de febrero", () => {
  it.each([
    ["1867-02-29", false],
    ["1868-02-29", true],
    ["1900-02-29", false],
    ["2000-02-29", true],
  ])("%s -> %s", (texto, esperado) => {
    expect(esFechaParcial(texto)).toBe(esperado);
  });
});

describe("primerDia y ultimoDia", () => {
  it.each([
    ["1867", "1867-01-01", "1867-12-31"],
    ["1867-04", "1867-04-01", "1867-04-30"],
    ["1868-02", "1868-02-01", "1868-02-29"],
    ["1868-04", "1868-04-01", "1868-04-30"],
    ["1867-03-12", "1867-03-12", "1867-03-12"],
  ])("%s va de %s a %s", (texto, primero, ultimo) => {
    expect(primerDia(fecha(texto))).toBe(primero);
    expect(ultimoDia(fecha(texto))).toBe(ultimo);
  });
});

describe("anioDe", () => {
  it.each([
    ["1867-03-12", 1867],
    ["0001", 1],
  ])("el año de %s es %i", (texto, anio) => {
    expect(anioDe(fecha(texto))).toBe(anio);
  });
});

describe("esSeguroAnterior", () => {
  it.each([
    ["1866", "1867", true],
    ["1867-02", "1867-03", true],
    ["1867-03-11", "1867-03-12", true],
    ["1867-03-12", "1867-03-12", false],
    ["1867", "1867-01-01", false],
    ["1867-12-31", "1867", false],
    ["1867-03-12", "1867", false],
    ["1867", "1866", false],
  ])("%s antes que %s -> %s", (a, b, esperado) => {
    expect(esSeguroAnterior(fecha(a), fecha(b))).toBe(esperado);
  });
});

describe("fechaEnMadrid", () => {
  it.each([
    ["invierno, a las 23:30 UTC ya es el día siguiente", "2026-12-28T23:30:00Z", "2026-12-29"],
    ["invierno, a las 22:30 UTC aún es el mismo día", "2026-12-28T22:30:00Z", "2026-12-28"],
    ["verano, a las 22:30 UTC ya es el día siguiente", "2026-07-14T22:30:00Z", "2026-07-15"],
  ])("en %s", (_caso, instante, esperado) => {
    expect(fechaEnMadrid(new Date(instante))).toBe(esperado);
  });
});

describe("primerDiaTrasAnios", () => {
  it.each([
    ["1855", "1867-01-01"],
    ["1855-03", "1867-03-01"],
    ["1855-03-12", "1867-03-12"],
    ["1888-02-29", "1900-03-01"],
    ["1840-02-29", "1852-02-29"],
    ["0001", "0013-01-01"],
  ])("%s más 12 años empieza el %s", (texto, esperado) => {
    expect(primerDiaTrasAnios(fecha(texto), 12)).toBe(esperado);
  });
});
