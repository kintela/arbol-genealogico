import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import type { FechaParcial } from "../../../../src/features/arbol/domain/fecha-parcial.ts";
import { comprobar, propuestaDeducida } from "../../../../scripts/importar-excel/comprobar.ts";
import { completarApellidos } from "../../../../scripts/importar-excel/deducir-apellidos.ts";
import { unirFichas } from "../../../../scripts/importar-excel/fichas.ts";
import type { Hoja } from "../../../../scripts/importar-excel/hoja.ts";
import { revisar } from "../../../../scripts/importar-excel/revision.ts";
import { generarInforme, recuentosPorMotivo } from "../../../../scripts/importar-excel/informe.ts";
import { deducirParejas } from "../../../../scripts/importar-excel/parejas.ts";
import { deducirProgenitores } from "../../../../scripts/importar-excel/progenitores.ts";
import { clasificarCeldas } from "../../../../scripts/importar-excel/textos.ts";
import { en, filaListado, ficha, hoja, linea, llave } from "../../../utils/hoja-ficticia.ts";

const informe = (contenido: Partial<Hoja>) => {
  const leida = hoja(contenido);
  let union = unirFichas(leida);
  const textos = clasificarCeldas(leida);
  const parejas = deducirParejas(leida, union.fichas);
  const deducido = deducirProgenitores(leida, union.fichas, parejas, textos);
  const { progenitores, apellidos, ...completa } = completarApellidos(union, deducido);
  union = completa.union;
  const propuesta = propuestaDeducida(union.fichas, parejas, progenitores);
  const hallazgos = comprobar(propuesta, leida.listado, HOY);
  return generarInforme(leida, union, textos, parejas, progenitores, hallazgos, apellidos);
};
const HOY = "2027-01-02" as FechaParcial;
const documento = (html: string) => new JSDOM(html).window.document;
const seccion = (html: string, titulo: string) =>
  Array.from(documento(html).querySelectorAll("section")).find((s) => s.querySelector("h2")?.textContent === titulo);
const apartado = (html: string, titulo: string) => seccion(html, titulo)?.textContent ?? "";

const cabeceras = (html: string, titulo: string) =>
  Array.from(seccion(html, titulo)?.querySelectorAll("th") ?? [], (th) => th.textContent);
const filasDe = (html: string, titulo: string) =>
  Array.from(seccion(html, titulo)?.querySelectorAll("tbody tr") ?? [], (tr) =>
    Array.from(tr.querySelectorAll("td"), (td) => td.textContent),
  );

describe("informe: recuentos (RF-3)", () => {
  it("cuenta fichas, recuadros vacíos, anotaciones y cuántas fichas se usan", () => {
    const recuadro = (fila: number) => ({ desde: en(9, fila), hasta: en(10, fila + 6) });
    const html = informe({
      separador: 71,
      fichas: [ficha(3, 13, "NOMBRE EN NEGRO"), ficha(3, 80, "Juan"), ficha(3, 90, "Marta"), ficha(3, 100, "Luisa")],
      listado: [filaListado(2, { filaAnclaje: 80 }), filaListado(3, { nombre: "Marta", filaAnclaje: 90 })],
      recuadros: [recuadro(35), recuadro(120)],
      celdas: [
        { columna: 2, fila: 85, valor: "Casados el" },
        { columna: 2, fila: 86, valor: "1890" },
        { columna: 8, fila: 65, valor: "RAMA UNO" },
      ],
    });
    const resumen = apartado(html, "Resumen");
    expect(resumen).toContain("Fichas con texto en el dibujo4");
    expect(resumen).toContain("de ellas, de la leyenda (no son personas)1");
    expect(resumen).toContain("Recuadros vacíos, que no se cargan2");
    expect(resumen).toContain("de ellos, en la leyenda1");
    expect(resumen).toContain("Filas del listado2");
    expect(resumen).toContain("unidas a su ficha2");
    expect(resumen).toContain("Fichas propuestas3");
    expect(resumen).toContain("Anotaciones de pareja en celdas1");
    expect(resumen).toContain("de ellas, sin pareja asignada1");
    expect(resumen).toContain("Celdas con una fecha1");
    expect(resumen).toContain("Celdas ignoradas de la leyenda y el índice1");
    expect(filasDe(html, "Celdas ignoradas: leyenda e índice")).toEqual([
      ["Fila 13, columna C", "Ficha de la leyenda"],
      ["Fila 65, columna H", "Celda de la leyenda o el índice"],
    ]);
    expect(filasDe(html, "Fechas y anotaciones en celdas")).toEqual([
      ["Fila 85, columna B", "Anotación de pareja"],
      ["Fila 86, columna B", "Fecha"],
    ]);
  });
});

describe("informe: dudas, avisos y fichas (RF-12)", () => {
  const DONDE = "Dónde mirar (1.ª pestaña)";

  it("cada duda dice dónde mirar en una columna propia, aparte de quién es, y deja la clave al final", () => {
    const html = informe({
      fichas: [ficha(20, 117, "Juan Robles", "n/.12-03-67", "+/.1940")],
      listado: [
        filaListado(2, { apellidos: "Robles", nacimiento: "12-03-67", defuncion: "1940", columna: 20, filaAnclaje: 117 }),
      ],
    });
    expect(cabeceras(html, "Dudas")).toEqual([DONDE, "Quién", "Qué se pregunta", "Clave interna"]);
    expect(filasDe(html, "Dudas")).toEqual([
      [
        "Fila 117, columna T",
        "Juan Robles (? – 1940)",
        "No se entiende la fecha de nacimiento. El listado pone «12-03-67» y el dibujo «12-03-67». Se propone dejarla sin fecha.",
        "fecha:F2:nacimiento",
      ],
    ]);
  });

  it("ordena las dudas por fila y, en la misma fila, por columna", () => {
    const html = informe({
      fichas: [ficha(5, 200, "Tres"), ficha(28, 30, "Dos")],
      celdas: [{ columna: 2, fila: 30, valor: "xx" }],
    });
    expect(filasDe(html, "Dudas").map((f) => [f[0], f[1]])).toEqual([
      ["Fila 30, columna B", "—"],
      ["Fila 30, columna AB", "Dos (? – ?)"],
      ["Fila 200, columna E", "Tres (? – ?)"],
    ]);
  });

  it("dos fichas con el mismo nombre y sin fechas se distinguen por dónde están", () => {
    const html = informe({ fichas: [ficha(3, 10, "Juan"), ficha(5, 30, "Juan")] });
    expect(cabeceras(html, "Fichas")).toEqual([DONDE, "Nombre", "Apellidos", "Nacimiento", "Defunción", "Nombre tomado del dibujo", "Referencia interna"]);
    expect(filasDe(html, "Fichas")).toEqual([
      ["Fila 10, columna C", "Juan", "", "", "", "", "C:C10"],
      ["Fila 30, columna E", "Juan", "", "", "", "", "C:E30"],
    ]);
  });

  it("cuenta y marca las fichas cuyo nombre se ha tomado del dibujo, para revisarlas", () => {
    const html = informe({
      fichas: [ficha(3, 10, "Juan", "Robles", "Gil"), ficha(3, 30, "Marta", "Gil")],
      listado: [
        filaListado(2, { apellidos: "Robles" }),
        filaListado(3, { nombre: "Marta", apellidos: "Gil", filaAnclaje: 30 }),
      ],
    });
    expect(apartado(html, "Resumen")).toContain("Fichas con el nombre completo tomado del dibujo1");
    expect(filasDe(html, "Fichas").map((f) => [f[2], f[5]])).toEqual([
      ["Robles Gil", "Sí"],
      ["Gil", ""],
    ]);
  });

  it("lista los avisos con dónde mirar en su columna, ordenados por fila", () => {
    const html = informe({ fichas: [ficha(3, 40, "Eva", "+/."), ficha(3, 10, "Marta", "+/.")] });
    expect(cabeceras(html, "Avisos")).toEqual([DONDE, "Quién", "Aviso"]);
    expect(filasDe(html, "Avisos")).toEqual([
      ["Fila 10, columna C", "Marta (? – ?)", "fallecido sin fecha"],
      ["Fila 40, columna C", "Eva (? – ?)", "fallecido sin fecha"],
    ]);
  });

  it("explica arriba dónde mirar y qué son las claves", () => {
    const explicacion = documento(informe({})).querySelector("h1 + p")?.textContent;
    expect(explicacion).toContain("primera pestaña del Excel (el dibujo)");
    expect(explicacion).toContain("cuadro de nombres");
    expect(explicacion).toContain("T117");
    expect(explicacion).toContain("no celdas");
  });

  it("dice cuando no hay dudas ni avisos", () => {
    const html = informe({});
    expect([apartado(html, "Dudas"), apartado(html, "Avisos")]).toEqual(["DudasNo hay.", "AvisosNo hay."]);
  });

  it("un nombre con marcas se ve como texto", () => {
    const html = informe({ fichas: [ficha(3, 10, '<b>Juan</b> & "Cía"')] });
    expect(documento(html).querySelector("b")).toBeNull();
    expect(apartado(html, "Fichas")).toContain('<b>Juan</b> & "Cía"');
  });

  it("no usa recursos externos ni scripts", () => {
    const pagina = documento(informe({ fichas: [ficha(3, 10, "Juan")] }));
    expect(pagina.querySelectorAll("script, link, img, iframe")).toHaveLength(0);
    expect(pagina.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute("content")).toContain(
      "default-src 'none'",
    );
  });
});

describe("informe: parejas (RF-7 a RF-9 y RF-39)", () => {
  const DONDE = "Dónde mirar (1.ª pestaña)";
  const COLUMNAS = [DONDE, "Una persona", "La otra", "Tipo", "Inicio", "Fin", "En qué se basa"];
  const persona = (nombre: string, fila: number, columna: number, color: "granate" | "negro") => ({
    ...ficha(columna, fila, nombre),
    color,
  });
  const en_listado = (fila: number, nombre: string, filaAnclaje: number, columna: number, papel: string) =>
    filaListado(fila, { nombre, filaAnclaje, columna, papel });
  const dosColumnas = (contenido: Partial<Hoja>) =>
    informe({
      fichas: [
        persona("Juan", 80, 3, "granate"),
        persona("Marta", 92, 3, "negro"),
        persona("Luis", 80, 9, "granate"),
        persona("Eva", 92, 9, "negro"),
      ],
      listado: [
        en_listado(2, "Juan", 80, 3, "Familiar directo"),
        en_listado(3, "Marta", 92, 3, "Cónyuge/pareja"),
        en_listado(4, "Luis", 80, 9, "Familiar directo"),
        en_listado(5, "Eva", 92, 9, "Cónyuge/pareja"),
      ],
      lineas: [linea(4, 87, 88), linea(4, 90, 91), linea(10, 87, 91, "000000")],
      celdas: [
        { columna: 4, fila: 88, valor: "Casados el" },
        { columna: 4, fila: 89, valor: "05-05-1890" },
      ],
      ...contenido,
    });

  it("las claras y las dudosas, con las dos personas, el tipo, las fechas y en qué se basan", () => {
    const html = dosColumnas({});
    expect(cabeceras(html, "Parejas claras")).toEqual(COLUMNAS);
    expect(filasDe(html, "Parejas claras")).toEqual([
      [
        "Fila 80, columna C",
        "Juan (? – ?)",
        "Marta (? – ?)",
        "casados",
        "1890-05-05",
        "",
        "Las dos fichas están unidas por una línea roja; entre ellas pone «Casados el» (fila 88, columna D). La fecha está en la fila 89, columna D. La otra ficha está en: fila 92, columna C.",
      ],
    ]);
    expect(cabeceras(html, "Parejas dudosas")).toEqual([...COLUMNAS, "Por qué es dudosa"]);
    expect(filasDe(html, "Parejas dudosas").map((f) => [f[0], f[1], f[2], f[3], f[7]])).toEqual([
      [
        "Fila 80, columna I",
        "Luis (? – ?)",
        "Eva (? – ?)",
        "pareja",
        "La línea es negra y no hay ningún texto: en la leyenda es «posible matrimonio o pareja».",
      ],
    ]);
    expect(apartado(html, "Resumen")).toContain("Parejas claras1");
    expect(apartado(html, "Resumen")).toContain("Parejas dudosas1");
    expect(apartado(html, "Resumen")).toContain("Dudas pendientes2");
  });

  it("enseña las anotaciones sin pareja y las líneas ignoradas por ir a un recuadro vacío", () => {
    const html = informe({
      fichas: [persona("Juan", 80, 3, "granate")],
      listado: [en_listado(2, "Juan", 80, 3, "Familiar directo")],
      recuadros: [{ desde: en(3, 92), hasta: en(4, 98) }],
      lineas: [linea(4, 87, 91)],
      celdas: [
        { columna: 4, fila: 89, valor: "Casados" },
        { columna: 4, fila: 150, valor: "Separados" },
      ],
    });
    expect(filasDe(html, "Líneas ignoradas: van a un recuadro vacío")).toEqual([
      ["Fila 80, columna C", "Juan (? – ?)", "Fila 92, columna C", "«Casados»"],
    ]);
    expect(filasDe(html, "Anotaciones sin pareja asignada")).toEqual([
      ["Fila 150, columna D", "La celda pone «Separados» y no se sabe de qué pareja es."],
    ]);
    const resumen = apartado(html, "Resumen");
    expect(resumen).toContain("Líneas hacia un recuadro vacío, ignoradas1");
    expect(resumen).toContain("de ellas, junto a una línea ignorada1");
  });

  it("no pregunta dos veces por la fecha de una pareja", () => {
    const html = dosColumnas({
      celdas: [
        { columna: 4, fila: 88, valor: "Casados el" },
        { columna: 4, fila: 89, valor: "05-05-90" },
      ],
    });
    expect(filasDe(html, "Dudas").map((f) => f[3])).toEqual(["pareja:F2+F3", "pareja:F4+F5"]);
  });
});

describe("recuentos por motivo", () => {
  const duda = (motivo: "fecha" | "texto sin clasificar") => ({ clave: "x", motivo, posicion: "A1", detalle: "" });

  it("en singular y en plural, sin datos", () => {
    expect(recuentosPorMotivo([duda("fecha"), duda("texto sin clasificar"), duda("texto sin clasificar")])).toEqual([
      "1 duda de fecha",
      "2 dudas de texto sin clasificar",
    ]);
  });
});

describe("informe: familias (RF-7)", () => {
  const ficha3 = (nombre: string, fila: number, columna: number, papel = "Familiar directo") => ({
    dibujo: ficha(columna, fila, nombre),
    listado: filaListado(fila, { nombre, papel, columna, filaAnclaje: fila }),
  });
  const personas = [
    ficha3("Juan", 80, 3),
    ficha3("Marta", 92, 3, "Cónyuge/pareja"),
    ficha3("Luisa", 78, 6),
    ficha3("Rosa", 200, 3),
  ];
  const html = () =>
    informe({
      fichas: personas.map((p) => p.dibujo),
      listado: personas.map((p) => p.listado),
      lineas: [linea(4, 87, 91)],
      llaves: [llave(5, 78, 100)],
      celdas: [
        { columna: 6, fila: 95, valor: "Pedro" },
        { columna: 20, fila: 300, valor: "xx" },
      ],
    });

  it("una tabla por familia, con progenitores e hijos, dónde mirar cada uno y las dudas", () => {
    expect(apartado(html(), "Familias")).toContain("Llave en la fila 78, columna E");
    expect(cabeceras(html(), "Familias")).toEqual(["Quién es", "Nombre", "Dónde mirar (1.ª pestaña)", "Duda"]);
    expect(filasDe(html(), "Familias")).toEqual([
      ["Progenitor o progenitora", "Juan (? – ?)", "Fila 80, columna C", ""],
      ["Progenitor o progenitora", "Marta (? – ?)", "Fila 92, columna C", ""],
      ["Hijo o hija", "Luisa (? – ?)", "Fila 78, columna F", ""],
      ["Hijo o hija (escrito en una celda)", "Pedro (? – ?)", "Fila 95, columna F", "Falta aprobar que es una persona."],
    ]);
  });

  it("lista las fichas sin progenitores y los textos sin clasificar", () => {
    expect(filasDe(html(), "Fichas sin progenitores").map((f) => [f[0], f[1]])).toEqual([
      ["Fila 80, columna C", "Juan (? – ?)"],
      ["Fila 92, columna C", "Marta (? – ?)"],
      ["Fila 200, columna C", "Rosa (? – ?)"],
    ]);
    expect(filasDe(html(), "Textos sin clasificar")).toEqual([["Fila 300, columna T", "La celda pone «xx»."]]);
    expect(filasDe(html(), "Dudas").map((f) => f[3])).toEqual(["persona:C:F95", "texto:C:T300"]);
    expect(apartado(html(), "Resumen")).toContain("Vínculos de progenitor claros4");
  });
});

describe("informe: la fecha ya leída en una pareja", () => {
  it("no se pregunta otra vez como celda suelta", () => {
    const html = informe({
      fichas: [
        { ...ficha(3, 80, "Juan"), color: "granate" },
        { ...ficha(3, 92, "Marta"), color: "negro" },
      ],
      listado: [
        filaListado(2, { papel: "Familiar directo", filaAnclaje: 80 }),
        filaListado(3, { nombre: "Marta", papel: "Cónyuge/pareja", filaAnclaje: 92 }),
      ],
      lineas: [linea(4, 87, 88), linea(4, 90, 91)],
      celdas: [
        { columna: 4, fila: 88, valor: "Casados el" },
        { columna: 4, fila: 89, valor: { numero: 1867, formatoFecha: true } },
      ],
    });
    expect(filasDe(html, "Dudas")).toEqual([]);
  });
});

describe("informe: lo que bloquea y lo que se revisa (RF-10, RF-11 y RF-22)", () => {
  const COLUMNAS = ["Dónde mirar (1.ª pestaña)", "Qué pasa", "Quién y dónde mirar", "Clave interna"];
  const fila = (n: number, nombre: string, nacimiento: string, papel: string) =>
    filaListado(n, { nombre, nacimiento, papel, filaAnclaje: n * 20 });
  const html = () =>
    informe({
      fichas: [ficha(3, 40, "Juan", "n/.01-01-1867"), ficha(3, 60, "Eva", "n/.01-01-1880")],
      listado: [fila(2, "Juan", "01-01-1867", "Cónyuge/pareja"), fila(3, "Eva", "01-01-1880", "Cónyuge/pareja")],
      lineas: [linea(4, 47, 59)],
      llaves: [],
    });
  const conHijo = () =>
    informe({
      fichas: [ficha(3, 40, "Juan", "n/.01-01-1867"), ficha(6, 40, "Luis", "n/.01-01-1870")],
      listado: [
        fila(2, "Juan", "01-01-1867", "Cónyuge/pareja"),
        filaListado(3, { nombre: "Luis", nacimiento: "01-01-1870", columna: 6, filaAnclaje: 40 }),
      ],
      llaves: [llave(5, 40, 46)],
    });

  it("aparta lo que bloquea, con cada persona implicada y dónde mirarla", () => {
    expect(cabeceras(conHijo(), "Bloquean la carga")).toEqual(COLUMNAS);
    expect(filasDe(conHijo(), "Bloquean la carga")).toEqual([
      [
        "Fila 40, columna F",
        "La primera persona no le saca 12 años a la segunda, así que no puede ser su progenitor.",
        "1) Juan (1867 – ?), Fila 40, columna C. 2) Luis (1870 – ?), Fila 40, columna F.",
        "regla:progenitor:F3<F2",
      ],
    ]);
    expect(apartado(conHijo(), "Resumen")).toContain("Incumplimientos que bloquean la carga1");
    expect(apartado(conHijo(), "Resumen")).toContain("1 de edad mínima");
  });

  it("y aparte lo que solo hay que revisar", () => {
    const pagina = informe({
      fichas: [ficha(3, 40, "Juan")],
      listado: [filaListado(2, { papel: "Cónyuge/pareja", filaAnclaje: 40 })],
    });
    expect(filasDe(pagina, "Bloquean la carga")).toEqual([]);
    expect(filasDe(pagina, "Para revisar: se puede responder «está bien así»")).toEqual([
      [
        "Fila 40, columna C",
        "Según el listado es cónyuge, pero el dibujo no lo une a nadie.",
        "1) Juan (? – ?), Fila 40, columna C.",
        "ausencia:F2:pareja",
      ],
    ]);
    expect(apartado(pagina, "Resumen")).toContain("Dudas pendientes1");
    expect(apartado(html(), "Bloquean la carga")).toContain("No hay.");
  });
});

describe("informe: el límite de fichas (RF-22)", () => {
  it("dice que no se puede confirmar", () => {
    const fichas = Array.from({ length: 501 }, (_, i) => ficha(3, 10 + i * 10, "Juan"));
    expect(apartado(informe({ fichas }), "Bloquean la carga")).toContain("Son 501 fichas y el árbol admite 500.");
  });
});

describe("informe: apellidos deducidos (issue #24)", () => {
  const hijo = (nombre: string, fila: number, columna: number, apellidos = "", papel = "Familiar directo") => ({
    dibujo: ficha(columna, fila, `${nombre} ${apellidos}`.trim()),
    listado: filaListado(fila, { nombre, apellidos, papel, columna, filaAnclaje: fila }),
  });
  const personas = [
    hijo("Juan", 80, 3, "Robles Mar"),
    hijo("Marta", 92, 3, "Sol Vega", "Cónyuge/pareja"),
    hijo("Luisa", 78, 6, "Robles Sol"),
    hijo("Pedro", 94, 6),
  ];
  const html = () =>
    informe({
      fichas: personas.map((p) => p.dibujo),
      listado: personas.map((p) => p.listado),
      lineas: [linea(4, 87, 91)],
      llaves: [llave(5, 78, 100)],
      celdas: [{ columna: 6, fila: 86, valor: "Eva" }],
    });

  it("marca cada uno con en qué se basa, y los cuenta", () => {
    expect(cabeceras(html(), "Apellidos deducidos")).toEqual([
      "Dónde mirar (1.ª pestaña)",
      "Nombre",
      "Apellidos",
      "En qué se basa",
    ]);
    expect(filasDe(html(), "Apellidos deducidos")).toEqual([
      ["Fila 86, columna F", "Eva", "Robles Sol", "Los mismos que su hermano o hermana Luisa."],
      ["Fila 94, columna F", "Pedro", "Robles Sol", "Los mismos que su hermano o hermana Luisa."],
    ]);
    expect(apartado(html(), "Resumen")).toContain("Apellidos deducidos2de ellos, copiados de un hermano2");
    expect(filasDe(html(), "Dudas")[0]?.[2]).toContain("Se le deducen los apellidos «Robles Sol».");
  });

  it("lista aparte a quien no se le pueden deducir, con el motivo", () => {
    expect(filasDe(html(), "Apellidos sin deducir")).toEqual([]);
    const sola = informe({ fichas: [personas[3]!.dibujo], listado: [personas[3]!.listado] });
    expect(filasDe(sola, "Apellidos sin deducir")).toEqual([
      ["Fila 94, columna F", "Pedro (? – ?)", "sin progenitores", ""],
    ]);
    expect(apartado(sola, "Resumen")).toContain("Sin apellidos y sin deducir1");
    expect(apartado(sola, "Resumen")).toContain("1 sin deducir: sin progenitores");
  });
});

describe("informe: nombres con los apellidos dentro", () => {
  const fichaDe = (nombre: string, fila: number, apellidos = "") => ({
    dibujo: ficha(3, fila, `${nombre} ${apellidos}`.trim()),
    listado: filaListado(fila, { nombre, apellidos, filaAnclaje: fila }),
  });
  const personas = [
    fichaDe("Ana Robles Luz", 100),
    fichaDe("Juan", 80, "Robles Mar"),
    fichaDe("Eva Robles", 90),
    fichaDe("Pedro Paz Lima", 110),
  ];
  const html = () => informe({ fichas: personas.map((p) => p.dibujo), listado: personas.map((p) => p.listado) });

  it("una tabla numerada y por filas con el corte que se propone", () => {
    expect(cabeceras(html(), "Cortes de nombre propuestos")).toEqual([
      "N.º",
      "Dónde mirar (1.ª pestaña)",
      "Nombre actual",
      "Nombre propuesto",
      "Apellidos propuestos",
      "Estado",
      "Clave interna",
    ]);
    expect(filasDe(html(), "Cortes de nombre propuestos")).toEqual([
      ["1", "Fila 90, columna C", "Eva Robles", "Eva", "Robles", "Sin confirmar", "corte:F90"],
      ["2", "Fila 100, columna C", "Ana Robles Luz", "Ana", "Robles Luz", "Sin confirmar", "corte:F100"],
    ]);
    expect(apartado(html(), "Cortes de nombre propuestos")).toContain("Ninguno se carga sin tu confirmación");
    expect(apartado(html(), "Resumen")).toContain("Cortes de nombre propuestos2");
    expect(filasDe(html(), "Fichas").map((f) => f[2])).toContain("Robles Luz");
  });

  it("marca los que ya están confirmados", () => {
    const leida = hoja({ fichas: personas.map((p) => p.dibujo), listado: personas.map((p) => p.listado) });
    const revision = revisar(leida, { huella: "h", texto: "excel = h\ncorte:F90 = aceptar", hoy: "2027-01-02" as FechaParcial });
    const { union, textos, parejas, progenitores, hallazgos, apellidos } = revision;
    const pagina = generarInforme(leida, union, textos, parejas, progenitores, hallazgos, apellidos, revision);
    expect(filasDe(pagina, "Cortes de nombre propuestos").map((f) => f[5])).toEqual(["Confirmado", "Sin confirmar"]);
  });

  it("aparte, las que no se pueden proponer", () => {
    expect(filasDe(html(), "Nombres sin separar")).toEqual([["Fila 110, columna C", "Pedro Paz Lima"]]);
    expect(apartado(html(), "Resumen")).toContain("Nombres sin separar1");
  });
});

describe("informe: lo decidido (RF-12, RF-14 y RF-15)", () => {
  const leida = hoja({
    fichas: [ficha(3, 80, "Juan"), ficha(3, 92, "Marta <b>"), ficha(6, 78, "Luisa")],
    listado: [
      filaListado(2, { filaAnclaje: 80, papel: "Familiar directo" }),
      filaListado(3, { nombre: "Marta <b>", filaAnclaje: 92, papel: "Cónyuge/pareja" }),
      filaListado(4, { nombre: "Luisa", columna: 6, filaAnclaje: 78, papel: "Familiar directo" }),
    ],
    lineas: [linea(4, 87, 91)],
    llaves: [llave(5, 78, 100)],
    celdas: [{ columna: 20, fila: 150, valor: "Rama 2" }],
  });
  const conLineas = (...lineas: string[]) => {
    const revision = revisar(leida, { huella: "h", texto: ["excel = h", ...lineas].join("\n"), hoy: HOY });
    const { union, textos, parejas, progenitores, hallazgos, apellidos } = revision;
    return generarInforme(leida, union, textos, parejas, progenitores, hallazgos, apellidos, revision);
  };

  it("solo pregunta lo que queda por decidir y dice qué se cargaría", () => {
    const html = conLineas("texto:C:T150 = ignorar");
    expect(filasDe(html, "Dudas")).toEqual([]);
    expect(apartado(html, "Resumen")).toContain("Dudas pendientes0");
    expect(apartado(html, "Resumen")).toContain("Fichas que se cargarían3");
    expect(apartado(html, "Resumen")).toContain("Vínculos de progenitor que se cargarían2");
    expect(apartado(html, "Resumen")).toContain("Parejas que se cargarían1");
    expect(filasDe(html, "Decisiones aplicadas")).toEqual([["texto:C:T150", "ignorar"]]);
  });

  it("enumera lo omitido, con quién es cada uno", () => {
    const html = conLineas("ficha:F3 = omitir");
    expect(filasDe(html, "Omitido por las decisiones")).toEqual([
      ["Ficha", "Marta <b> (? – ?)"],
      ["Progenitor", "Marta <b> (? – ?), de Luisa (? – ?)"],
      ["Pareja", "Juan (? – ?) y Marta <b> (? – ?)"],
    ]);
  });

  it("dice las líneas que no valen", () => {
    const html = conLineas("ficha:F9 = omitir");
    expect(filasDe(html, "Líneas de decisiones.txt que no valen")).toEqual([["2", expect.stringContaining("no está en el informe")]]);
  });
});
