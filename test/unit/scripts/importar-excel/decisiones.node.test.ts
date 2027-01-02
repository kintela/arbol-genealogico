import { describe, expect, it } from "vitest";
import type { FechaParcial } from "../../../../src/features/arbol/domain/fecha-parcial.ts";
import { anadirPendientes, interpretar, leerDecisiones } from "../../../../scripts/importar-excel/decisiones.ts";
import { aprobar, porQueNoVale } from "../../../../scripts/importar-excel/aprobacion.ts";
import { revisar } from "../../../../scripts/importar-excel/revision.ts";
import type { FilaListado, Hoja } from "../../../../scripts/importar-excel/hoja.ts";
import { en, filaListado, ficha, hoja, linea, llave } from "../../../utils/hoja-ficticia.ts";

describe("leer decisiones.txt (P7)", () => {
  it("lee la huella y una decisión por línea, sin comentarios ni líneas en blanco", () => {
    const texto = "excel = 3f9a\n\n# un comentario\nprogenitores:F52 = F12 F13\r\npareja:F12+F13 =\n";
    expect(leerDecisiones(texto)).toEqual({
      huella: "3f9a",
      lineas: [
        { numero: 4, clave: "progenitores:F52", valor: "F12 F13" },
        { numero: 5, clave: "pareja:F12+F13", valor: "" },
      ],
      errores: [],
    });
  });
});

describe("líneas que no se pueden leer (RF-15)", () => {
  it("una sin «=» y una clave repetida se señalan con su número", () => {
    expect(leerDecisiones("excel = a\nesto no es nada\nficha:F2 = omitir\nficha:F2 = omitir\n").errores).toEqual([
      { numero: 2, motivo: "No se entiende: falta «=»." },
      { numero: 4, motivo: "Está repetida: ya se dice en la línea 3." },
    ]);
  });
});

// Juan y Marta (columna C) se unen por la D; la llave va en la E. Luisa y Pedro son sus hijos; Sol no cuelga
// de nadie, «Eva» está escrita en una celda dentro de la llave y hay un texto que no es nada.
const persona = (fila: number, nombre: string, columna: number, datos: Partial<FilaListado> = {}) => {
  const completa = { nombre, columna, filaAnclaje: fila, papel: "Familiar directo", ...datos };
  const lineas = [`${completa.nombre} ${completa.apellidos ?? ""}`.trim()];
  if (completa.nacimiento) lineas.push(`n/.${String(completa.nacimiento)}`);
  return { dibujo: ficha(columna, fila, ...lineas), listado: filaListado(fila, completa) };
};

type Escena = { readonly juan?: string; readonly luisa?: string; readonly pedro?: string; readonly sol?: string; readonly escrita?: string; readonly mas?: Partial<Hoja> };

const escena = ({ juan = "1860", luisa = "1885", pedro = "12-03-67", sol = "Sol", escrita = "Eva", mas = {} }: Escena = {}) => {
  const personas = [
    persona(80, "Juan", 3, { apellidos: "Robles", nacimiento: juan }),
    persona(92, "Marta", 3, { apellidos: "Gil", papel: "Cónyuge/pareja" }),
    persona(78, "Luisa", 6, { apellidos: "Robles Gil", nacimiento: luisa }),
    persona(94, "Pedro", 6, { apellidos: "Robles Gil", nacimiento: pedro }),
    persona(110, sol, 6),
  ];
  return hoja({
    fichas: personas.map((p) => p.dibujo),
    listado: personas.map((p) => p.listado),
    lineas: [linea(4, 87, 91)],
    llaves: [llave(5, 78, 100)],
    recuadros: [{ desde: en(5, 30), hasta: en(6, 36) }],
    celdas: [
      { columna: 6, fila: 88, valor: escrita },
      { columna: 20, fila: 150, valor: "Rama 2" },
    ],
    ...mas,
  });
};

const HOY = "2027-01-02" as FechaParcial;
const HUELLA = "3f9a";
const ORIGEN = { excel: HUELLA, rutaDelExcel: "/privada/ficticio.xlsx", decisiones: "d1" };

const revision = (lineas: readonly string[] = [], opciones: Escena = {}) =>
  revisar(escena(opciones), {
    huella: HUELLA,
    texto: [`excel = ${HUELLA}`, ...lineas].join("\n"),
    hoy: HOY,
  });

type Revision = ReturnType<typeof revision>;
const pendientes = ({ pendientes }: Revision) => pendientes.map((d) => d.clave).sort();
const ficha_ = ({ propuesta }: Revision, ref: string) => propuesta.personas.find((p) => p.ref === ref);
const refs = ({ propuesta }: Revision) => propuesta.personas.map((p) => p.ref);
const vinculos = ({ propuesta }: Revision) => propuesta.progenitores.map((v) => `${v.hijo}<${v.progenitor}`).sort();
const parejas = ({ propuesta }: Revision) =>
  propuesta.parejas.map((p) => `${p.una}+${p.otra} ${p.tipo} ${p.inicio ?? ""} ${p.fin ?? ""}`.trim());

const TODAS_LAS_DUDAS = ["ausencia:F110:progenitores", "fecha:F94:nacimiento", "persona:C:F88", "texto:C:T150"];
const RESPUESTAS = [
  "fecha:F94:nacimiento = aceptar",
  "persona:C:F88 = aceptar",
  "texto:C:T150 = ignorar",
  "ausencia:F110:progenitores = bien",
];
const LINEAS_DE_HIJOS = ["F78<F80", "F78<F92", "F94<F80", "F94<F92", "C:F88<F80", "C:F88<F92"].sort();

describe("sin decisiones", () => {
  it("queda pendiente todo lo que se pregunta, y se cargaría lo propuesto", () => {
    const sin = revision();
    expect(pendientes(sin)).toEqual(TODAS_LAS_DUDAS);
    // El orden del listado, y después lo escrito en celdas
    expect(refs(sin)).toEqual(["F80", "F92", "F78", "F94", "F110", "C:F88"]);
    expect(vinculos(sin)).toEqual(LINEAS_DE_HIJOS);
    expect(parejas(sin)).toEqual(["F80+F92 pareja"]);
  });
});

describe("aceptar, ignorar un texto y «está bien así» (RF-13 y RF-36)", () => {
  it("no queda nada pendiente y no cambia lo que se carga", () => {
    const con = revision(RESPUESTAS);
    expect(con.errores).toEqual([]);
    expect(pendientes(con)).toEqual([]);
    expect(con.propuesta).toEqual(revision().propuesta);
  });

  it("una línea sin respuesta sigue pendiente (RF-16)", () => {
    expect(pendientes(revision([...RESPUESTAS.slice(1), "fecha:F94:nacimiento ="]))).toEqual(["fecha:F94:nacimiento"]);
  });
});

describe("corregir un dato (RF-13)", () => {
  it("la duda se cierra y se cargará lo corregido, también lo que no se preguntaba", () => {
    const con = revision([
      "fecha:F94:nacimiento = 1887-03-12",
      "ficha:F110:apellidos = Soler",
      "ficha:F78:nacimiento = omitir",
    ]);
    expect(con.errores).toEqual([]);
    expect(pendientes(con)).toEqual(["ausencia:F110:progenitores", "persona:C:F88", "texto:C:T150"]);
    expect(ficha_(con, "F94")?.nacimiento).toBe("1887-03-12");
    expect(ficha_(con, "F110")?.apellidos).toBe("Soler");
    expect(ficha_(con, "F78")?.nacimiento).toBeNull();
  });
});

describe("corregir el nombre de quien no tiene apellidos", () => {
  it("se queda como se escribe: no se le vuelve a proponer un corte", () => {
    const con = revision(["ficha:F110:nombre = Sol Robles"]);
    expect(ficha_(con, "F110")).toMatchObject({ nombre: "Sol Robles", apellidos: "" });
  });
});

describe("fijar progenitores y añadir o quitar un vínculo (RF-13)", () => {
  it("«progenitores» sustituye a los propuestos, también por uno solo", () => {
    const con = revision(["progenitores:F94 = F80", "progenitores:F78 = ninguno"]);
    expect(vinculos(con)).toEqual(["C:F88<F80", "C:F88<F92", "F94<F80"]);
    expect(con.omitidos.progenitores).toEqual([
      { hijo: "F78", progenitor: "F80" },
      { hijo: "F78", progenitor: "F92" },
      { hijo: "F94", progenitor: "F92" },
    ]);
  });

  it("añade el que falta y quita el que sobra, y deduce los apellidos con los que quedan", () => {
    const con = revision(["progenitor:F110<F80 = añadir", "progenitor:F110<F92 = añadir", "progenitor:F78<F92 = omitir"]);
    expect(vinculos(con)).toEqual([...LINEAS_DE_HIJOS.filter((v) => v !== "F78<F92"), "F110<F80", "F110<F92"].sort());
    expect(ficha_(con, "F110")?.apellidos).toBe("Robles Gil");
    // Al tener progenitores, deja de faltarle alguien
    expect(pendientes(con)).not.toContain("ausencia:F110:progenitores");
  });
});

describe("parejas: omitir, crear, cambiar tipo y fechas (RF-13)", () => {
  it("la clave vale en cualquier orden y los datos sustituyen a los propuestos", () => {
    const con = revision(["pareja:F92+F80 = casados inicio 1884 fin 1900"]);
    expect(con.errores).toEqual([]);
    expect(parejas(con)).toEqual(["F80+F92 casados 1884 1900"]);
  });

  it("omite una y crea otra entre dos fichas", () => {
    const con = revision(["pareja:F80+F92 = omitir", "pareja:F80+F110 = pareja"]);
    expect(parejas(con)).toEqual(["F80+F110 pareja"]);
    expect(con.omitidos.parejas.map((p) => `${p.una}+${p.otra}`)).toEqual(["F80+F92"]);
  });

  it("«aceptar» la deja como se propone", () => {
    expect(parejas(revision(["pareja:F80+F92 = aceptar"]))).toEqual(["F80+F92 pareja"]);
  });
});

describe("omitir una ficha (RF-14)", () => {
  it("omite sus vínculos, los enumera y cierra las dudas sobre ella", () => {
    const con = revision(["ficha:F92 = omitir", "persona:C:F88 = omitir", "ficha:F94 = omitir"]);
    expect(refs(con)).toEqual(["F80", "F78", "F110"]);
    expect(vinculos(con)).toEqual(["F78<F80"]);
    expect(parejas(con)).toEqual([]);
    expect(con.omitidos.fichas).toEqual(["F92", "C:F88", "F94"]);
    expect(con.omitidos.progenitores).toHaveLength(5);
    expect(con.omitidos.parejas).toHaveLength(1);
    expect(pendientes(con)).toEqual(["ausencia:F110:progenitores", "texto:C:T150"]);
  });
});

describe("lo que incumple una regla (RF-40)", () => {
  const joven: Escena = { juan: "1880" };

  it("no se admite aceptarlo: sigue pendiente", () => {
    const con = revision(["regla:progenitor:F78<F80 = aceptar"], joven);
    expect(con.errores).toEqual([
      { numero: 2, motivo: "Lo que incumple una regla no se puede aceptar: hay que corregir u omitir (RF-40)." },
    ]);
    expect(pendientes(con)).toContain("regla:progenitor:F78<F80");
  });

  it("al omitir el vínculo deja de estar pendiente", () => {
    const con = revision(["progenitor:F78<F80 = omitir"], joven);
    expect(pendientes(con)).not.toContain("regla:progenitor:F78<F80");
  });

  it("las reglas se comprueban sobre el resultado: una corrección puede incumplirlas", () => {
    expect(pendientes(revision(["ficha:F78:nacimiento = 1865"]))).toContain("regla:progenitor:F78<F80");
  });
});

describe("líneas que no valen: no se aplica ninguna (RF-15)", () => {
  const NO_EXISTE = "Se refiere a algo que no está en el informe. No se pueden añadir personas.";

  it.each([
    ["una ficha que no existe", "ficha:F999 = omitir", NO_EXISTE],
    ["una persona en un recuadro vacío", "persona:C:E30 = aceptar", NO_EXISTE],
    ["un progenitor en un recuadro vacío", "progenitor:F110<C:E30 = añadir", NO_EXISTE],
    ["un vínculo que no existe", "progenitor:F110<F80 = omitir", NO_EXISTE],
    ["una pareja que no existe", "pareja:F80+F110 = omitir", NO_EXISTE],
    ["alguien consigo mismo", "pareja:F80+F80 = casados", NO_EXISTE],
    ["un texto que no existe", "texto:C:Z1 = ignorar", NO_EXISTE],
    ["un vínculo que ya está", "progenitor:F78<F80 = añadir", "Ese vínculo ya está."],
    ["una clave desconocida", "cosa:F80 = bien", "No se entiende."],
    ["una respuesta que no es", "texto:C:T150 = vale", "No se entiende: aquí se contesta «ignorar»."],
    [
      "una fecha mal escrita",
      "ficha:F78:nacimiento = ayer",
      "No se entiende el valor: una fecha se escribe AAAA, AAAA-MM o AAAA-MM-DD.",
    ],
    [
      "un tipo de pareja que no es",
      "pareja:F80+F92 = novios",
      "No se entiende: «casados», «separados» o «pareja», con «inicio» y «fin» si los hay.",
    ],
  ])("%s", (_, linea, motivo) => {
    const con = revision(["fecha:F94:nacimiento = 1887", linea]);
    expect(con.errores).toEqual([{ numero: 3, motivo }]);
    expect(con.propuesta).toEqual(revision().propuesta);
    expect(pendientes(con)).toEqual(TODAS_LAS_DUDAS);
  });

  it.each([
    ["usar una ficha omitida", ["ficha:F92 = omitir", "progenitores:F94 = F92"]],
    ["corregir una ficha omitida", ["ficha:F92 = omitir", "ficha:F92:apellidos = Gil"]],
    ["aceptar a quien se omite", ["ficha:C:F88 = omitir", "persona:C:F88 = aceptar"]],
    ["corregir dos veces el mismo dato", ["fecha:F94:nacimiento = 1887", "ficha:F94:nacimiento = 1888"]],
    ["la misma pareja al revés", ["pareja:F80+F92 = casados", "pareja:F92+F80 = omitir"]],
    ["quitar a quien se elige", ["progenitores:F94 = F80", "progenitor:F94<F80 = omitir"]],
    ["añadir a quien no tiene", ["progenitores:F94 = ninguno", "progenitor:F94<F110 = añadir"]],
  ])("dos que se contradicen: %s", (_, lineas) => {
    expect(revision(lineas).errores).toEqual([{ numero: 3, motivo: "Contradice a la línea 2." }]);
  });
});

// Sol pasa a llamarse «Eva Robles»: «Robles» consta como apellido, así que se propone partirlo
const conCorte = (...lineas: string[]) => revision(lineas, { sol: "Eva Robles" });
const partida = (r: Revision, ref = "F110") => [ficha_(r, ref)?.nombre, ficha_(r, ref)?.apellidos];
const cortesPendientes = (r: Revision) => pendientes(r).filter((clave) => clave.startsWith("corte:"));

describe("los cortes de nombre necesitan confirmación (RF-13 y RF-17)", () => {
  it("sin decisión queda pendiente, y no deja aprobar diciendo cuántos", () => {
    expect(cortesPendientes(conCorte())).toEqual(["corte:F110"]);
    expect(() => aprobar(conCorte(...RESPUESTAS), ORIGEN, () => "id")).toThrow(
      "Quedan 1 decisiones pendientes, 1 de ellas cortes de nombre sin confirmar.",
    );
  });

  it("aceptado, se carga partido", () => {
    const aceptado = conCorte("corte:F110 = aceptar");
    expect(cortesPendientes(aceptado)).toEqual([]);
    expect(partida(aceptado)).toEqual(["Eva", "Robles"]);
  });

  it("corregido, se carga como dice la línea", () => {
    const corregido = conCorte("corte:F110 = Eva María | Robles Gil");
    expect(cortesPendientes(corregido)).toEqual([]);
    expect(partida(corregido)).toEqual(["Eva María", "Robles Gil"]);
  });

  it("corregir sus apellidos también lo decide: el corte no se aplica", () => {
    const corregido = conCorte("ficha:F110:apellidos = omitir");
    expect(cortesPendientes(corregido)).toEqual([]);
    expect(partida(corregido)).toEqual(["Eva Robles", ""]);
  });

  it("de quien se omite no se pregunta", () => {
    expect(cortesPendientes(conCorte("ficha:F110 = omitir"))).toEqual([]);
  });

  it.each([
    ["sin separador", "corte:F110 = Eva Robles", "No se entiende: «aceptar», o «Nombre | Apellidos»."],
    ["sin apellidos", "corte:F110 = Eva |", "No se entiende: «aceptar», o «Nombre | Apellidos»."],
    ["de nadie", "corte:F999 = aceptar", "Se refiere a algo que no está en el informe. No se pueden añadir personas."],
  ])("una línea %s no vale", (_, linea, motivo) => {
    expect(conCorte(linea).errores).toEqual([{ numero: 2, motivo }]);
  });

  it("no puede contradecir una corrección del nombre", () => {
    const lineas = ["ficha:F110:nombre = Eva", "corte:F110 = aceptar"];
    expect(conCorte(...lineas).errores).toEqual([{ numero: 3, motivo: "Contradice a la línea 2." }]);
  });

  it("a una persona escrita en una celda ya no se le dice que queda todo en el nombre", () => {
    const enCelda = revision([], { escrita: "Eva Robles Mar" });
    const duda = enCelda.pendientes.find((d) => d.clave === "persona:C:F88")!;
    expect(duda.detalle).toContain("Se propone partirlo en nombre «Eva» y apellidos «Robles Mar»");
    expect(duda.detalle).not.toContain("queda todo en el nombre");
    expect(cortesPendientes(enCelda)).toEqual(["corte:C:F88"]);
  });
});

describe("cada respuesta y cada error (RF-13 a RF-15)", () => {
  const base = {
    personas: new Set(["F2", "F3", "F4"] as const),
    vinculos: [{ hijo: "F4" as const, progenitor: "F2" as const }],
    parejas: [],
    dudas: new Set(["ficha:F9"]),
  };
  const leidas = (...lineas: readonly string[]) =>
    interpretar(leerDecisiones(lineas.join("\n")).lineas, base);

  it.each([
    ["el nombre no se puede omitir", "ficha:F2:nombre = omitir"],
    ["corregir a quien no está", "ficha:F999:apellidos = Gil"],
    ["progenitores de quien no está", "progenitores:F999 = aceptar"],
    ["elegir a quien no está", "progenitores:F4 = F999"],
    ["un vínculo con otra palabra", "progenitor:F4<F2 = bien"],
    ["una ausencia con otra palabra", "ausencia:F2:pareja = vale"],
  ])("%s", (_, linea) => {
    expect(leidas(linea).errores).toHaveLength(1);
  });

  it("aceptar los progenitores propuestos no elige otros", () => {
    expect(leidas("progenitores:F4 = aceptar").decisiones).toMatchObject([{ tipo: "progenitores", refs: null }]);
  });

  it("omitir una fila del listado que no tiene ficha es una respuesta", () => {
    expect(leidas("ficha:F9 = omitir")).toMatchObject({ errores: [], decisiones: [{ tipo: "respuesta" }] });
  });

  it.each([
    ["aceptar sus progenitores", "progenitores:F4 = aceptar"],
    ["quitarle un vínculo", "progenitor:F4<F2 = omitir"],
  ])("de quien se omite se puede %s sin contradecirse", (_, linea) => {
    expect(leidas("ficha:F4 = omitir", linea).errores).toEqual([]);
  });

  it.each([
    ["añadirle un vínculo", "progenitor:F4<F3 = añadir"],
    ["crearle una pareja", "pareja:F3+F4 = casados"],
  ])("de quien se omite no se puede %s", (_, linea) => {
    expect(leidas("ficha:F4 = omitir", linea).errores).toEqual([{ numero: 2, motivo: "Contradice a la línea 1." }]);
  });
});

describe("personas que podrían ser la misma (RF-36)", () => {
  const base = {
    personas: new Set(["F2", "F3", "F4"] as const),
    vinculos: [],
    parejas: [],
    dudas: new Set<string>(),
  };
  const contestar = (clave: string) => interpretar([{ numero: 2, clave, valor: "bien" }], base);

  it.each(["repetida:F2+F3", "repetida:F2+F3+F4"])("«%s = bien» se admite", (clave) => {
    expect(contestar(clave)).toMatchObject({ errores: [], decisiones: [{ clave, tipo: "respuesta" }] });
  });

  it("con una ficha que no existe, no", () => {
    expect(contestar("repetida:F2+F3+F9").errores).toHaveLength(1);
  });
});

describe("el Excel ha cambiado (RF-16)", () => {
  it("se detiene sin aplicar nada", () => {
    expect(() => revisar(escena(), { huella: "otra", texto: "excel = 3f9a", hoy: HOY })).toThrow(
      "El Excel no es el mismo",
    );
  });

  it("sin fichero de decisiones todavía, no hay nada que comparar", () => {
    expect(revisar(escena(), { huella: HUELLA, texto: null, hoy: HOY }).errores).toEqual([]);
  });
});

describe("regenerar decisiones.txt (RF-16)", () => {
  const dudas = (...claves: string[]) => claves.map((clave) => ({ clave }));

  it("la primera vez lleva la huella y una línea vacía por cada duda", () => {
    const texto = anadirPendientes(null, HUELLA, dudas("fecha:F94:nacimiento", "pareja:F80+F92"));
    expect(leerDecisiones(texto)).toMatchObject({
      huella: HUELLA,
      lineas: [
        { clave: "fecha:F94:nacimiento", valor: "" },
        { clave: "pareja:F80+F92", valor: "" },
      ],
      errores: [],
    });
    expect(texto.startsWith("#")).toBe(true);
  });

  it("conserva lo escrito tal cual y añade solo lo que falta, sin repetirlo", () => {
    const escrito = `excel = ${HUELLA}\n# mi nota\npareja:F92+F80   =  casados`;
    const texto = anadirPendientes(escrito, HUELLA, dudas("pareja:F80+F92", "texto:C:T150"));
    expect(texto).toBe(`${escrito}\ntexto:C:T150 =\n`);
    expect(anadirPendientes(texto, HUELLA, dudas("texto:C:T150"))).toBe(texto);
  });

  it("lo que incumple una regla no lleva línea que contestar, sino un comentario", () => {
    const texto = anadirPendientes(`excel = ${HUELLA}\n`, HUELLA, dudas("regla:progenitor:F78<F80"));
    expect(texto).toBe(`excel = ${HUELLA}\n# Pendiente regla:progenitor:F78<F80: corrige u omite (no se puede aceptar).\n`);
    expect(anadirPendientes(texto, HUELLA, dudas("regla:progenitor:F78<F80"))).toBe(texto);
  });
});

describe("la aprobación (RF-17, RF-18, RF-35)", () => {
  let n = 0;
  const nuevoId = () => `id-${++n}`;

  it("son claros los vínculos que salen solos del dibujo y no se han tocado", () => {
    expect(revision(RESPUESTAS).claros).toEqual([...LINEAS_DE_HIJOS, "F80+F92 pareja"].sort());
    expect(revision([...RESPUESTAS, "progenitores:F94 = F80", "pareja:F80+F92 = casados"]).claros).toEqual(
      LINEAS_DE_HIJOS.filter((v) => !v.startsWith("F94")),
    );
  });

  it("las escritas en celdas van después, de arriba abajo y de izquierda a derecha (RF-35)", () => {
    const persona = (ref: `C:${string}`) => ({ ref, posicion: ref.slice(2), nombre: "Eva", apellidos: "", nacimiento: null, defuncion: null });
    const propuesta = { personas: [persona("C:D90"), persona("C:F20"), persona("C:D20")], progenitores: [], parejas: [] };
    const aprobacion = aprobar({ propuesta, claros: [], errores: [], pendientes: [] }, ORIGEN, nuevoId);
    expect(aprobacion.personas.map((p) => p.ref)).toEqual(["C:D20", "C:F20", "C:D90"]);
  });

  it("guarda lo que se cargará, con un id por persona, en el orden del listado y después las celdas", () => {
    n = 0;
    const aprobacion = aprobar(revision(RESPUESTAS), ORIGEN, nuevoId);
    expect(aprobacion.excel).toBe(HUELLA);
    expect(aprobacion.personas.map((p) => [p.ref, p.id])).toEqual([
      ["F78", "id-1"],
      ["F80", "id-2"],
      ["F92", "id-3"],
      ["F94", "id-4"],
      ["F110", "id-5"],
      ["C:F88", "id-6"],
    ]);
    expect(aprobacion.personas[1]).toMatchObject({ nombre: "Juan", apellidos: "Robles", nacimiento: "1860", defuncion: null });
    expect(aprobacion.progenitores).toHaveLength(6);
    expect(aprobacion.parejas).toEqual([{ una: "F80", otra: "F92", tipo: "pareja", inicio: null, fin: null }]);
    expect(porQueNoVale(aprobacion, revision(RESPUESTAS), ORIGEN)).toBeNull();
  });

  it.each([
    ["una fecha corregida", [...RESPUESTAS, "ficha:F110:nacimiento = 1890"], "el contenido"],
    ["un vínculo menos", [...RESPUESTAS, "progenitor:F78<F80 = omitir"], "los vínculos claros"],
    ["un vínculo decidido aunque quede igual", [...RESPUESTAS, "pareja:F80+F92 = aceptar"], "los vínculos claros"],
  ])("deja de valer con %s", (_, lineas, queHaCambiado) => {
    const aprobacion = aprobar(revision(RESPUESTAS), ORIGEN, nuevoId);
    expect(porQueNoVale(aprobacion, revision(lineas), ORIGEN)).toBe(`Ha cambiado ${queHaCambiado}: hay que aprobar otra vez.`);
  });

  it.each([
    ["con otro decisiones.txt, aunque se cargue lo mismo", { decisiones: "d2" }, "Ha cambiado decisiones.txt"],
  ])("deja de valer %s", (_, cambio, motivo) => {
    const aprobacion = aprobar(revision(RESPUESTAS), ORIGEN, nuevoId);
    expect(porQueNoVale(aprobacion, revision(RESPUESTAS), { ...ORIGEN, ...cambio })).toBe(`${motivo}: hay que aprobar otra vez.`);
  });

  it("deja de valer si la aprobación se ha tocado", () => {
    const aprobacion = aprobar(revision(RESPUESTAS), ORIGEN, nuevoId);
    expect(porQueNoVale({ ...aprobacion, huellaDeClaros: "otra" }, revision(RESPUESTAS), ORIGEN)).toBe(
      "No es como la dejó «aprobar»: hay que aprobar otra vez.",
    );
  });

  it("si vuelve a haber algo pendiente, no vale", () => {
    const aprobacion = aprobar(revision(RESPUESTAS), ORIGEN, nuevoId);
    expect(porQueNoVale(aprobacion, revision(), ORIGEN)).toBe("Quedan 4 decisiones pendientes.");
  });

  it("deja de valer con otro Excel", () => {
    const aprobacion = aprobar(revision(RESPUESTAS), ORIGEN, nuevoId);
    expect(porQueNoVale(aprobacion, revision(RESPUESTAS), { ...ORIGEN, excel: "otra" })).toBe("Es de otro Excel: hay que aprobar otra vez.");
  });

  it.each([
    ["dudas pendientes", [] as string[], "Quedan 4 decisiones pendientes."],
    ["líneas que no valen", ["cosa = 1"], "Hay 1 líneas de decisiones.txt que no valen."],
  ])("no se aprueba con %s", (_, lineas, motivo) => {
    expect(() => aprobar(revision(lineas), ORIGEN, nuevoId)).toThrow(motivo);
  });
});
