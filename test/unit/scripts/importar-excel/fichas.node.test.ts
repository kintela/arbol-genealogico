import { describe, expect, it } from "vitest";
import { unirFichas } from "../../../../scripts/importar-excel/fichas.ts";
import { en, filaListado, ficha, hoja } from "../../../utils/hoja-ficticia.ts";

const juan = (dibujo: string[], listado: Parameters<typeof filaListado>[1] = {}) =>
  unirFichas(hoja({ fichas: [ficha(3, 10, ...dibujo)], listado: [filaListado(2, listado)] }));

describe("listado y dibujo coinciden (RF-2)", () => {
  it("sin contar espacios, mayúsculas ni separadores, no hay duda y se toma el listado", () => {
    const union = juan(["  juan   ROBLES", "n/. 12-03-1867"], {
      nombre: "Juan",
      apellidos: "Robles",
      nacimiento: "12/03/1867",
    });
    expect(union.dudas).toEqual([]);
    expect(union.fichas).toEqual([
      { ref: "F2", posicion: "C10", nombre: "Juan", apellidos: "Robles", nacimiento: "1867-03-12", defuncion: null },
    ]);
    expect(union.filasUnidas).toBe(1);
  });

  it("el nombre y las fechas pueden ir en la misma línea", () => {
    expect(juan(["      Juan Robles     n/.1867", "."], { apellidos: "Robles", nacimiento: "1867" }).dudas).toEqual([]);
  });

  it("separa el nacimiento y la defunción de una celda del listado", () => {
    const union = juan(["Juan", "n/.1867", "+/.1940"], { nacimiento: "1867 +/.1940" });
    expect([union.fichas[0]?.nacimiento, union.fichas[0]?.defuncion, union.dudas]).toEqual(["1867", "1940", []]);
  });
});

describe("listado y dibujo difieren (RF-2)", () => {
  it("un nombre distinto es una duda con los dos textos", () => {
    expect(juan(["Joan"]).dudas).toEqual([
      { clave: "nombre:F2", motivo: "diferencia", posicion: "C10", detalle: "¿Cómo se llama? El listado pone «Juan» y el dibujo «Joan». Se propone lo del listado." },
    ]);
  });

  it("una fecha distinta es una duda y se propone la del listado", () => {
    const union = juan(["Juan", "n/.1870"], { nacimiento: "1867" });
    expect(union.dudas).toEqual([
      { clave: "fecha:F2:nacimiento", motivo: "diferencia", posicion: "C10", detalle: "¿Cuál es la fecha de nacimiento? El listado pone «1867» y el dibujo «1870». Se propone lo del listado." },
    ]);
    expect(union.fichas[0]?.nacimiento).toBe("1867");
  });

  it("un dato que solo está en el dibujo es una duda", () => {
    expect(juan(["Juan", "n/.1867", "+/.1940"], { nacimiento: "1867" }).dudas).toEqual([
      { clave: "fecha:F2:defuncion", motivo: "diferencia", posicion: "C10", detalle: "¿Cuál es la fecha de defunción? El listado no pone ninguna y el dibujo «1940». Se propone dejarla sin fecha, como el listado." },
    ]);
  });

  it("un dato que solo está en el listado no es una duda", () => {
    expect(juan(["Juan"], { nacimiento: "1867", defuncion: "1940" }).dudas).toEqual([]);
  });
});

describe("fechas dudosas de una ficha (RF-5)", () => {
  it.each([
    [["Juan", "n/.12-03-67"], { nacimiento: "12-03-67" }, "El listado pone «12-03-67» y el dibujo «12-03-67»"],
    [["Juan"], { nacimiento: "12-03-67" }, "El listado pone «12-03-67» y el dibujo no pone ninguna"],
    [["Juan", "n/.12-03-67"], {}, "El listado no pone ninguna y el dibujo «12-03-67»"],
  ])("es una sola duda de fecha, con el texto original: %j", (dibujo, listado, textos) => {
    const union = juan(dibujo, listado);
    const detalle = `No se entiende la fecha de nacimiento. ${textos}. Se propone dejarla sin fecha.`;
    expect(union.dudas).toEqual([{ clave: "fecha:F2:nacimiento", motivo: "fecha", posicion: "C10", detalle }]);
    expect(union.fichas[0]?.nacimiento).toBeNull();
  });

  it("si el dibujo es dudoso y el listado no, es una diferencia", () => {
    expect(juan(["Juan", "n/.12-03-67"], { nacimiento: "1867" }).dudas[0]?.motivo).toBe("diferencia");
  });

  it("dos defunciones distintas en el listado son una duda", () => {
    const union = juan(["Juan"], { nacimiento: "1867 + 1940", defuncion: "1941" });
    expect([union.dudas[0]?.clave, union.dudas[0]?.motivo, union.fichas[0]?.defuncion]).toEqual([
      "fecha:F2:defuncion",
      "fecha",
      null,
    ]);
  });

  it("una celda numérica del listado se lee como tal", () => {
    const union = juan(["Juan"], { nacimiento: { numero: 1867, formatoFecha: false } });
    expect(union.fichas[0]?.nacimiento).toBe("1867");
  });
});

describe("falta uno de los dos (RF-2 y RF-32)", () => {
  it("una ficha que solo está en el dibujo se propone, con una duda y sin deducir apellidos", () => {
    const union = unirFichas(hoja({ fichas: [ficha(3, 10, "Rosa  Gil", "n/.1870")] }));
    expect(union.fichas).toEqual([
      { ref: "C:C10", posicion: "C10", nombre: "Rosa Gil", apellidos: "", nacimiento: "1870", defuncion: null },
    ]);
    expect(union.dudas).toEqual([
      { clave: "persona:C:C10", motivo: "solo en el dibujo", posicion: "C10", detalle: "Esta ficha está en el dibujo y no en el listado. ¿Se carga? Se propone «Rosa Gil», sin separar apellidos." },
    ]);
  });

  it("sus fechas dudosas son otra duda", () => {
    const union = unirFichas(hoja({ fichas: [ficha(3, 10, "Rosa", "+/.40")] }));
    expect(union.dudas.map((d) => [d.clave, d.motivo])).toEqual([
      ["persona:C:C10", "solo en el dibujo"],
      ["fecha:C:C10:defuncion", "fecha"],
    ]);
  });

  it("la duda de una fecha que no se entiende dice qué pone el dibujo", () => {
    const union = unirFichas(hoja({ fichas: [ficha(3, 10, "Rosa", "+/.40")] }));
    expect(union.dudas[1]?.detalle).toBe("No se entiende la fecha de defunción: el dibujo pone «40». Se propone dejarla sin fecha.");
  });

  it("una fila del listado sin ficha en su sitio es una duda", () => {
    const union = unirFichas(hoja({ listado: [filaListado(7, { columna: 28, filaAnclaje: 120 })] }));
    expect(union.dudas).toEqual([
      { clave: "ficha:F7", motivo: "fila sin ficha", posicion: "AB120", detalle: "La fila 7 del listado (2.ª pestaña), «Juan», no tiene ficha en ese sitio del dibujo. De momento no se carga." },
    ]);
    expect([union.fichas, union.filasUnidas]).toEqual([[], 0]);
  });

  it("primero las del listado, en su orden, y después las demás de arriba abajo y de izquierda a derecha", () => {
    const union = unirFichas(
      hoja({
        fichas: [ficha(9, 40, "Tres"), ficha(5, 40, "Dos"), ficha(20, 12, "Uno"), ficha(3, 50, "Juan"), ficha(3, 10, "Juan")],
        listado: [filaListado(2, { filaAnclaje: 50 }), filaListado(3)],
      }),
    );
    expect(union.fichas.map((f) => f.ref)).toEqual(["F2", "F3", "C:T12", "C:E40", "C:I40"]);
  });
});

describe("fallecido sin fecha (RF-34)", () => {
  it.each([
    [["Juan", "+/."], {}],
    [["Juan"], { nacimiento: "1867 +/." }],
  ])("avisa: %j", (dibujo, listado) => {
    expect(juan(dibujo, listado).avisos).toEqual([{ motivo: "fallecido sin fecha", posicion: "C10" }]);
  });

  it.each([
    [["Juan", "+/.1940"], {}],
    [["Juan", "+/."], { defuncion: "1940" }],
    [["Juan", "+/."], { defuncion: "40" }],
    [["Juan", "n/."], {}],
  ])("no avisa: %j", (dibujo, listado) => {
    expect(juan(dibujo, listado).avisos).toEqual([]);
  });

  it("también en una ficha que solo está en el dibujo", () => {
    expect(unirFichas(hoja({ fichas: [ficha(3, 10, "Rosa", "+/.")] })).avisos).toHaveLength(1);
  });
});

describe("la cabecera: leyenda e índice (RF-33)", () => {
  it("no propone como personas las fichas de la leyenda, y dice cuáles ignora", () => {
    const union = unirFichas(hoja({ separador: 71, fichas: [ficha(3, 13, "NOMBRE EN NEGRO"), ficha(3, 80, "Rosa")] }));
    expect([union.fichas.map((f) => f.ref), union.fichasIgnoradas]).toEqual([["C:C80"], ["C13"]]);
  });

  it("una ficha del listado se usa aunque esté en la cabecera", () => {
    const union = unirFichas(hoja({ separador: 71, fichas: [ficha(3, 10, "Juan")], listado: [filaListado(2)] }));
    expect([union.filasUnidas, union.fichasIgnoradas]).toEqual([1, []]);
  });

  it("avisa de las formas que no reconoce, salvo las de la cabecera", () => {
    const forma = (fila: number) => ({ desde: en(9, fila), hasta: en(10, fila + 1) });
    const union = unirFichas(hoja({ separador: 71, desconocidas: [forma(20), forma(90)] }));
    expect(union.avisos).toEqual([{ motivo: "forma no reconocida", posicion: "I90" }]);
  });
});

describe("fechas metidas en el nombre o los apellidos del listado", () => {
  it("se separan: no quedan en los apellidos ni dan una duda", () => {
    const union = juan(["Juan Robles   n/.12-03-1867"], { apellidos: "Robles      n/.12-03-1867" });
    expect([union.fichas[0]?.apellidos, union.fichas[0]?.nacimiento, union.dudas]).toEqual(["Robles", "1867-03-12", []]);
  });

  it("también si van en el nombre, con la defunción", () => {
    const union = juan(["Juan n./1867 +/.1940"], { nombre: "Juan n./1867 +/.1940" });
    const propuesta = union.fichas[0];
    expect([propuesta?.nombre, propuesta?.nacimiento, propuesta?.defuncion, union.dudas]).toEqual([
      "Juan",
      "1867",
      "1940",
      [],
    ]);
  });

  it("si contradice a la columna de nacimiento, es una duda", () => {
    const union = juan(["Juan n/.1867"], { apellidos: "n/.1867", nacimiento: "1870" });
    expect(union.dudas[0]?.clave).toBe("fecha:F2:nacimiento");
  });
});

describe("el dibujo añade apellidos al listado", () => {
  it.each([
    [["Juan", "Robles", "Gil", "n/.1867"], "Juan", "Robles", "Robles Gil"],
    [["Juan Robles  de la Vega"], "Juan", "Robles", "Robles de la Vega"],
    [["  JUAN", "ROBLES -", "Gil-Soler."], "JUAN", "robles -", "ROBLES - Gil-Soler."],
  ])("toma el nombre completo del dibujo, sin duda, y lo marca: %j", (dibujo, nombre, delListado, apellidos) => {
    const union = juan(dibujo, { apellidos: delListado, nacimiento: dibujo.includes("n/.1867") ? "1867" : "" });
    expect(union.dudas).toEqual([]);
    expect(union.fichas[0]).toMatchObject({ nombre, apellidos, nombreDelDibujo: true });
  });

  it("si coinciden, no marca nada", () => {
    expect(juan(["Juan", "Robles"], { apellidos: "Robles" }).fichas[0]).not.toHaveProperty("nombreDelDibujo");
  });

  it.each([
    [["Juan", "Gil", "Soler"], "Robles"],
    [["Pedro", "Robles", "Gil"], "Robles"],
    [["Juan", "Gil", "Robles"], "Robles"],
  ])("si se contradicen, es una duda y se propone el listado: %j", (dibujo, apellidos) => {
    const union = juan(dibujo, { apellidos });
    expect(union.dudas.map((d) => d.clave)).toEqual(["nombre:F2"]);
    expect(union.fichas[0]).toMatchObject({ nombre: "Juan", apellidos });
    expect(union.fichas[0]).not.toHaveProperty("nombreDelDibujo");
  });

  it.each([
    [["Juan", "Robles"], ""],
    [["Juan", "Robles", "(viudo)"], "Robles"],
    [["Juan", "Robles", "2º"], "Robles"],
  ])("si el añadido no se puede separar con seguridad, es una duda que lo dice: %j", (dibujo, apellidos) => {
    const union = juan(dibujo, { apellidos });
    expect(union.dudas[0]?.detalle).toContain(
      "El dibujo añade algo al final que no se puede separar con seguridad en nombre y apellidos.",
    );
    expect(union.fichas[0]).toMatchObject({ nombre: "Juan", apellidos });
  });
});
