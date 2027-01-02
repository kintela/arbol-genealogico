import { describe, expect, it } from "vitest";
import { unirFichas } from "../../../../scripts/importar-excel/fichas.ts";
import type { Hoja } from "../../../../scripts/importar-excel/hoja.ts";
import { deducirParejas } from "../../../../scripts/importar-excel/parejas.ts";
import { filaListado, ficha, hoja, linea } from "../../../utils/hoja-ficticia.ts";

// Juan ocupa las filas 80 a 86 y Marta las 92 a 98; la línea que los une va por la columna D
const juan = { ...ficha(3, 80, "Juan"), color: "granate" as const };
const marta = { ...ficha(3, 92, "Marta"), color: "negro" as const };
const DIRECTO = { papel: "Familiar directo", filaAnclaje: 80 };
const CONYUGE = { nombre: "Marta", papel: "Cónyuge/pareja", filaAnclaje: 92 };

const pareja = (contenido: Partial<Hoja> = {}): Hoja =>
  hoja({
    fichas: [juan, marta],
    listado: [filaListado(2, DIRECTO), filaListado(3, CONYUGE)],
    lineas: [linea(4, 87, 91)],
    ...contenido,
  });
const deducir = (contenido: Partial<Hoja> = {}) => {
  const leida = pareja(contenido);
  return deducirParejas(leida, unirFichas(leida).fichas);
};

describe("dos fichas unidas por una línea (RF-7)", () => {
  it("sin anotación y con la línea roja, son una pareja clara y sin fechas", () => {
    const { parejas, dudas } = deducir();
    expect(parejas).toEqual([
      {
        clave: "pareja:F2+F3",
        posicion: "C80",
        otraPosicion: "C92",
        tipo: "pareja",
        inicio: null,
        fin: null,
        base: "Las dos fichas están unidas por una línea roja, sin anotación.",
        reparos: [],
      },
    ]);
    expect(dudas).toEqual([]);
  });
});

const celda = (fila: number, valor: Hoja["celdas"][number]["valor"], columna = 4) => ({ columna, fila, valor });
// Con texto, la línea va en dos tramos y la anotación queda en el hueco
const EN_DOS_TRAMOS = [linea(4, 87, 88), linea(4, 90, 91)];
const anotada = (...textos: string[]) =>
  deducir({ lineas: EN_DOS_TRAMOS, celdas: textos.map((texto, i) => celda(88 + i, texto)) });

describe("anotaciones de pareja (RF-8)", () => {
  it.each([
    ["Casados el", "casados", "1890-05-05", null],
    ["Casado el", "casados", "1890-05-05", null],
    ["Casados", "casados", "1890-05-05", null],
    ["Casados civil", "casados", "1890-05-05", null],
    ["Boda civil", "casados", "1890-05-05", null],
    ["Separados", "separados", null, "1890-05-05"],
    ["Separado", "separados", null, "1890-05-05"],
    ["Saparado", "separados", null, "1890-05-05"],
    ["Pareja", "pareja", "1890-05-05", null],
  ])("«%s» con la fecha debajo", (texto, tipo, inicio, fin) => {
    const { parejas, dudas } = anotada(texto, "05-05-1890");
    expect(parejas).toMatchObject([{ tipo, inicio, fin, reparos: [] }]);
    expect(dudas).toEqual([]);
  });

  it.each([
    ["Casados el", "casados"],
    ["Boda civil", "casados"],
    ["Separados", "separados"],
    ["Pareja", "pareja"],
  ])("«%s» sin fecha debajo", (texto, tipo) => {
    expect(anotada(texto).parejas).toMatchObject([{ tipo, inicio: null, fin: null, reparos: [] }]);
  });

  it("«por poderes» acompaña a la de casados, y la fecha va debajo de las dos", () => {
    expect(anotada("Casados", "por poderes", "1890").parejas).toMatchObject([
      { tipo: "casados", inicio: "1890", reparos: [] },
    ]);
  });

  it("la fecha puede ser una celda de fecha de Excel, y dice dónde está la anotación", () => {
    const { parejas } = deducir({
      lineas: EN_DOS_TRAMOS,
      celdas: [celda(88, "Casados el"), celda(89, { numero: 18388, formatoFecha: true })],
    });
    expect(parejas).toMatchObject([{ inicio: "1950-05-05" }]);
    expect(parejas[0]?.base).toBe(
      "Las dos fichas están unidas por una línea roja; entre ellas pone «Casados el» (fila 88, columna D). La fecha está en la fila 89, columna D.",
    );
  });
});

const NEGRAS = [linea(4, 87, 91, "000000")];

describe("color de la línea", () => {
  it("negra y sin texto, es una duda: posible matrimonio o pareja", () => {
    const { parejas, dudas } = deducir({ lineas: NEGRAS });
    const reparo = "La línea es negra y no hay ningún texto: en la leyenda es «posible matrimonio o pareja».";
    expect(parejas).toMatchObject([{ tipo: "pareja", inicio: null, fin: null, reparos: [reparo] }]);
    expect(dudas).toEqual([
      {
        clave: "pareja:F2+F3",
        motivo: "pareja",
        posicion: "C80",
        detalle: `¿Son pareja Juan y Marta? ${reparo} Se propone «pareja», sin fechas.`,
      },
    ]);
  });

  it("de otro color y sin texto, también es una duda", () => {
    expect(deducir({ lineas: [linea(4, 87, 91, "800000")] }).parejas[0]?.reparos).toEqual([
      "La línea no es roja ni negra y no hay ningún texto.",
    ]);
  });

  it.each(["000000", "800000"])("con texto manda el texto, sea cual sea el color (%s)", (color) => {
    const { parejas, dudas } = deducir({
      lineas: [linea(4, 87, 88, color), linea(4, 90, 91, color)],
      celdas: [celda(88, "Casados")],
    });
    expect([parejas[0]?.tipo, parejas[0]?.reparos, dudas]).toEqual(["casados", [], []]);
  });
});

describe("las señales de una pareja clara, cada una por separado (RF-9)", () => {
  const reparos = (contenido: Partial<Hoja>) => deducir(contenido).parejas.map((p) => p.reparos);

  it.each([
    ["las dos son familiares directos", "Familiar directo"],
    ["de una no consta el papel", ""],
  ])("%s", (_caso, papel) => {
    const listado = [filaListado(2, DIRECTO), filaListado(3, { ...CONYUGE, papel })];
    expect(reparos({ listado, fichas: [juan, { ...marta, color: null }] })).toEqual([
      ["Según el listado, no son un familiar directo y su cónyuge."],
    ]);
  });

  it("el color del nombre contradice el papel del listado", () => {
    expect(reparos({ fichas: [juan, { ...marta, color: "granate" }] })).toEqual([
      ["El color del nombre de Marta no coincide con su papel en el listado."],
    ]);
  });

  it("si de una no consta el color, no se contradice nada", () => {
    expect(reparos({ fichas: [juan, { ...marta, color: null }] })).toEqual([[]]);
  });

  it("hay otra candidata: las dos parejas son dudas", () => {
    const eva = { ...ficha(3, 104, "Eva"), color: "negro" as const };
    const listado = [
      filaListado(2, DIRECTO),
      filaListado(3, CONYUGE),
      filaListado(4, { ...CONYUGE, nombre: "Eva", filaAnclaje: 104 }),
    ];
    const conDosParejas = { fichas: [juan, marta, eva], listado, lineas: [linea(4, 87, 91), linea(4, 99, 103)] };
    // Marta queda entre las dos: Juan y Marta, y Marta y Eva (las dos cónyuges, además)
    expect(reparos(conDosParejas)).toEqual([
      ["Marta aparece también en otra pareja."],
      ["Según el listado, no son un familiar directo y su cónyuge.", "Marta aparece también en otra pareja."],
    ]);
  });

  it("la línea no llega hasta las dos fichas: no se amplía el margen, es una duda", () => {
    expect(reparos({ lineas: [linea(4, 90, 91)] })).toEqual([["La línea no llega hasta las dos fichas."]]);
  });

  it("una flecha con una sola punta no une parejas", () => {
    expect(deducir({ lineas: [{ ...linea(4, 87, 91), puntaInicio: false }] }).parejas).toEqual([]);
  });

  it("dos fichas en columnas distintas no son pareja", () => {
    const apartada = { ...ficha(8, 92, "Marta"), color: "negro" as const };
    const listado = [filaListado(2, DIRECTO), filaListado(3, { ...CONYUGE, columna: 8 })];
    expect(deducir({ fichas: [juan, apartada], listado }).parejas).toEqual([]);
  });
});

describe("anotaciones que son una duda (RF-39)", () => {
  it("una de casados y otra de separados: se propone «separados», con cada fecha en su sitio", () => {
    const { parejas, dudas } = anotada("Casados el", "1890", "Separados", "1895");
    expect(parejas).toMatchObject([
      { tipo: "separados", inicio: "1890", fin: "1895", reparos: ["Hay una anotación de casados y otra de separados."] },
    ]);
    expect(dudas.map((d) => d.detalle)).toEqual([
      "¿Son pareja Juan y Marta? Hay una anotación de casados y otra de separados. Se propone «separados», inicio 1890 y fin 1895.",
    ]);
  });

  it.each([
    ["repetida", ["Casados el", "Casados"], "La anotación está repetida o se contradice."],
    ["contradictoria", ["Pareja", "Casados"], "La anotación está repetida o se contradice."],
    ["«por poderes» sin la de casados", ["por poderes"], "Pone «por poderes» sin la anotación de casados."],
    ["no reconocida", ["Juntos"], "Entre las dos pone «Juntos», que no es una anotación conocida."],
  ])("%s", (_caso, textos, reparo) => {
    expect(anotada(...textos).parejas[0]?.reparos).toEqual([reparo]);
  });

  it("una fecha que no se entiende: se propone sin fecha y no se pregunta dos veces", () => {
    const { parejas, fechasDeParejas } = anotada("Casados el", "05-05-90");
    expect(parejas).toMatchObject([
      { tipo: "casados", inicio: null, reparos: ["No se entiende la fecha «05-05-90»."] },
    ]);
    expect(fechasDeParejas).toEqual(["D89"]);
  });

  it("un texto junto a un tramo, fuera del hueco de la línea, no es una anotación de la pareja", () => {
    const lejos = { ...marta, desde: { ...marta.desde, fila: 130 }, hasta: { ...marta.hasta, fila: 136 } };
    const { parejas } = deducir({
      fichas: [juan, lejos],
      listado: [filaListado(2, DIRECTO), filaListado(3, { ...CONYUGE, filaAnclaje: 130 })],
      lineas: [linea(4, 87, 108), linea(4, 111, 129)],
      // Una persona escrita como texto junto al primer tramo, y la anotación en el hueco
      celdas: [celda(95, "Pedro Soler"), celda(109, "Casados")],
    });
    expect(parejas).toMatchObject([{ tipo: "casados", reparos: [] }]);
  });

  it("una fecha sin anotación encima no se pierde", () => {
    const { parejas } = deducir({ lineas: EN_DOS_TRAMOS, celdas: [celda(89, "1890")] });
    expect(parejas[0]?.reparos).toEqual(["Entre las dos hay una fecha sin anotación: «1890»."]);
  });

  it("una anotación lejos de cualquier pareja es una duda sin asignar", () => {
    const { parejas, dudas, sinAsignar } = deducir({ celdas: [celda(130, "Casados el")] });
    expect(parejas[0]?.tipo).toBe("pareja");
    expect(sinAsignar).toEqual(["D130"]);
    expect(dudas).toEqual([
      {
        clave: "anotacion:C:D130",
        motivo: "anotación sin pareja",
        posicion: "D130",
        detalle: "La celda pone «Casados el» y no se sabe de qué pareja es.",
      },
    ]);
  });

  it("a la misma distancia de dos parejas, es una duda con las dos", () => {
    const vecina = { ...ficha(5, 80, "Luis"), color: "granate" as const };
    const otra = { ...ficha(5, 92, "Eva"), color: "negro" as const };
    const listado = [
      filaListado(2, DIRECTO),
      filaListado(3, CONYUGE),
      filaListado(4, { ...DIRECTO, nombre: "Luis", columna: 5 }),
      filaListado(5, { ...CONYUGE, nombre: "Eva", columna: 5 }),
    ];
    const { parejas, dudas, sinAsignar } = deducir({
      fichas: [juan, marta, vecina, otra],
      listado,
      lineas: [linea(4, 87, 91), linea(6, 87, 91)],
      celdas: [celda(89, "Casados el", 5)],
    });
    expect(parejas.map((p) => p.tipo)).toEqual(["pareja", "pareja"]);
    expect(sinAsignar).toEqual(["E89"]);
    expect(dudas.map((d) => d.detalle)).toEqual([
      "La celda pone «Casados el» y puede ser de dos parejas: Juan y Marta, o Luis y Eva.",
    ]);
  });

  it("con una línea justo en su columna, es de esa pareja y no de la de al lado", () => {
    const vecina = { ...ficha(5, 80, "Luis"), color: "granate" as const };
    const otra = { ...ficha(5, 92, "Eva"), color: "negro" as const };
    const listado = [
      filaListado(2, DIRECTO),
      filaListado(3, CONYUGE),
      filaListado(4, { ...DIRECTO, nombre: "Luis", columna: 5 }),
      filaListado(5, { ...CONYUGE, nombre: "Eva", columna: 5 }),
    ];
    const { parejas } = deducir({
      fichas: [juan, marta, vecina, otra],
      listado,
      lineas: [linea(4, 87, 91), linea(5, 87, 91)],
      celdas: [celda(89, "Casados el", 5)],
    });
    expect(parejas.map((p) => p.tipo)).toEqual(["pareja", "casados"]);
  });
});

describe("recuadros vacíos (RF-31 y regla del 2027-01-02)", () => {
  const recuadro = (fila: number) => ({ desde: { columna: 3, fila, dx: 0, dy: 0 }, hasta: { columna: 4, fila: fila + 6, dx: 0, dy: 0 } });
  const conRecuadro = { fichas: [juan], recuadros: [recuadro(92)], listado: [filaListado(2, DIRECTO)] };

  it.each(["FF0000", "000000"])("la línea de una ficha a un recuadro se ignora (%s)", (color) => {
    const { parejas, dudas, avisos, ignoradas, sinAsignar } = deducir({
      ...conRecuadro,
      lineas: [linea(4, 87, 91, color)],
      celdas: [celda(89, "Casados el")],
    });
    expect([parejas, dudas, avisos, sinAsignar]).toEqual([[], [], [], []]);
    expect(ignoradas).toEqual([{ posicion: "C80", recuadro: "C92", anotaciones: ["«Casados el»"] }]);
  });

  it("entre dos recuadros no hay nada que contar", () => {
    const { ignoradas } = deducir({ fichas: [], listado: [], recuadros: [recuadro(80), recuadro(92)] });
    expect(ignoradas).toEqual([]);
  });

  it("una línea que pasa por un recuadro vacío es un aviso con su posición", () => {
    const { avisos } = deducir({ ...conRecuadro, lineas: [linea(4, 87, 120)] });
    expect(avisos).toEqual([{ motivo: "línea que pasa por un recuadro vacío", posicion: "C92" }]);
  });

  it("también si la línea es horizontal", () => {
    const horizontal = { ...linea(1, 95, 95), fin: { columna: 9, fila: 95, dx: 0, dy: 0 } };
    const { avisos } = deducir({ ...conRecuadro, lineas: [horizontal] });
    expect(avisos).toEqual([{ motivo: "línea que pasa por un recuadro vacío", posicion: "C92" }]);
  });
});

describe("la leyenda (RF-33)", () => {
  it("sus fichas, líneas y recuadros de ejemplo no son parejas ni se cuentan como ignorados", () => {
    const { parejas, dudas, avisos, ignoradas, sinAsignar } = deducir({
      separador: 200,
      celdas: [celda(89, "Casados el")],
    });
    expect([parejas, dudas, avisos, ignoradas, sinAsignar]).toEqual([[], [], [], [], []]);
  });
});

describe("la celda de la fecha", () => {
  it("con formato de fecha y cuatro cifras es una fecha, y se dice en qué celda está", () => {
    const { parejas, dudas } = deducir({
      lineas: EN_DOS_TRAMOS,
      celdas: [celda(88, "Casados el"), celda(89, { numero: 1867, formatoFecha: true })],
    });
    expect(parejas).toMatchObject([{ inicio: "1905-02-09", reparos: [] }]);
    expect(parejas[0]?.base).toContain("La fecha está en la fila 89, columna D.");
    expect(dudas).toEqual([]);
  });
});
