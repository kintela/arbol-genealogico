import { describe, expect, it } from "vitest";
import { clasificarCeldas } from "../../../../scripts/importar-excel/textos.ts";
import { hoja } from "../../../utils/hoja-ficticia.ts";

const celda = (columna: number, fila: number, valor: string | { numero: number; formatoFecha: boolean }) => ({
  columna,
  fila,
  valor,
});
const clasificar = (...valores: Parameters<typeof celda>[2][]) =>
  clasificarCeldas(hoja({ celdas: valores.map((valor, i) => celda(2, 80 + i, valor)) }));

describe("leyenda e índice (RF-33)", () => {
  it("las celdas de la cabecera se ignoran y se enumeran", () => {
    const textos = clasificarCeldas(
      hoja({ separador: 71, celdas: [celda(8, 65, "RAMA UNO"), celda(10, 65, "1"), celda(11, 65, "AL")] }),
    );
    expect([textos.ignoradas, textos.dudas]).toEqual([["H65", "J65", "K65"], []]);
  });

  it("por debajo de la cabecera, no se ignora nada", () => {
    expect(clasificarCeldas(hoja({ separador: 71, celdas: [celda(8, 72, "RAMA UNO")] })).ignoradas).toEqual([]);
  });
});

describe("anotaciones de pareja", () => {
  it.each([
    "Casados el",
    "Casado el",
    "Casados",
    "Casados civil",
    "Boda civil",
    "por poderes",
    "Separados",
    "Separado",
    "Saparado",
    "Pareja",
    "  CASADOS EL ",
  ])("reconoce «%s»", (texto) => {
    const textos = clasificar(texto);
    expect([textos.anotaciones, textos.dudas]).toEqual([["B80"], []]);
  });
});

describe("fechas en celdas", () => {
  it.each(["05-05-1890", "n/. 5-05-1890", "-", { numero: 18388, formatoFecha: true }, { numero: 1890, formatoFecha: false }])(
    "reconoce %j",
    (valor) => {
      const textos = clasificar(valor);
      expect([textos.fechas, textos.dudas]).toEqual([["B80"], []]);
    },
  );

  it.each([
    ["05-05-90", "05-05-90"],
    ["05-05-1890 + 40", "05-05-1890 + 40"],
    [{ numero: 73, formatoFecha: false }, "73"],
  ])("una fecha dudosa es una duda con el texto original: %j", (valor, texto) => {
    expect(clasificar(valor).dudas).toEqual([
      { clave: "fecha:C:B80", motivo: "fecha", posicion: "B80", detalle: `La celda pone «${texto}» y no se entiende como fecha. ¿Qué fecha es?` },
    ]);
  });
});

describe("lo demás", () => {
  it("es un texto sin clasificar, que es una duda", () => {
    expect(clasificar("xx", "Juntos").dudas).toEqual([
      { clave: "texto:C:B80", motivo: "texto sin clasificar", posicion: "B80", detalle: "La celda pone «xx» y no se sabe qué es. ¿Es una persona, una anotación o se ignora?" },
      { clave: "texto:C:B81", motivo: "texto sin clasificar", posicion: "B81", detalle: "La celda pone «Juntos» y no se sabe qué es. ¿Es una persona, una anotación o se ignora?" },
    ]);
  });
});
