// Las funciones de fecha de Postgres contra las de TypeScript (RF-40), y «hoy» en Madrid.
import { describe, expect, it } from "vitest";
import {
  esFechaParcial,
  fechaEnMadrid,
  primerDia,
  primerDiaTrasAnios,
  ultimoDia,
  type FechaParcial,
} from "@/features/arbol/domain/fecha-parcial";
import { ejecutarSql } from "../soporte/sql";

const dos = (numero: number) => String(numero).padStart(2, "0");
const ANIOS = ["0000", "0001", "0004", "0100", "0400", "1867", "1868", "1888", "1900", "2000", "2023", "2024", "9999"];
const MESES = Array.from({ length: 14 }, (_, mes) => dos(mes));
const DIAS = ["00", "01", "27", "28", "29", "30", "31", "32"];
const MAL_FORMADAS = ["", "1867-", "1867-3", "1867-03-1", "18670312", "67", "marzo 1867", " 1867", "1867 ", "1867\n", "１８６７"];

/** Todas las combinaciones de año, mes y día en sus bordes, y lo que no tiene el formato. */
const REJILLA = [
  ...MAL_FORMADAS,
  ...ANIOS.flatMap((anio) => [
    anio,
    ...MESES.flatMap((mes) => [`${anio}-${mes}`, ...DIAS.map((dia) => `${anio}-${mes}-${dia}`)]),
  ]),
];
const VALIDAS = REJILLA.filter((texto): texto is FechaParcial => esFechaParcial(texto));

/** Una fila por fecha, en el mismo orden, con las columnas de `seleccion` sobre el texto `f`. */
function enPostgres(fechas: readonly string[], seleccion: string): string[] {
  return ejecutarSql(
    `select ${seleccion} from json_array_elements_text(:'fechas'::json) with ordinality as t(f, n) order by n;`,
    { fechas: JSON.stringify(fechas) },
  );
}

describe("las funciones de fecha de Postgres dan lo mismo que las de TypeScript", () => {
  it("es una fecha parcial o no", () => {
    const esperado = REJILLA.map((texto) => (esFechaParcial(texto) ? "t" : "f"));

    expect(enPostgres(REJILLA, "privado.es_fecha_parcial(f)")).toEqual(esperado);
  });

  it("primer y último día posibles", () => {
    const esperado = VALIDAS.map((fecha) => `${primerDia(fecha)}|${ultimoDia(fecha)}`);

    expect(enPostgres(VALIDAS, "privado.primer_dia(f), privado.ultimo_dia(f)")).toEqual(esperado);
  });

  it.each([0, 1, 12, 100])("primer día %i años después", (anios) => {
    const esperado = VALIDAS.map((fecha) => primerDiaTrasAnios(fecha, anios));

    expect(enPostgres(VALIDAS, `privado.mas_anios(f, ${anios})`)).toEqual(esperado);
  });
});

describe("«hoy» es la fecha en Madrid", () => {
  it.each([
    ["en invierno", "2026-12-28T23:30:00Z", "2026-12-29"],
    ["en verano", "2026-06-30T22:30:00Z", "2026-07-01"],
    ["una hora antes, en invierno", "2026-12-28T22:30:00Z", "2026-12-28"],
  ])("%s, a las %s ya es %s", (_estacion, instante, hoy) => {
    expect(ejecutarSql("select privado.hoy_madrid(:'instante'::timestamptz);", { instante })).toEqual([hoy]);
    expect(fechaEnMadrid(new Date(instante))).toBe(hoy);
  });

  it("sin instante, es la de ahora", () => {
    expect(ejecutarSql("select privado.hoy_madrid();")).toEqual([fechaEnMadrid(new Date())]);
  });
});
