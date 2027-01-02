import { describe, expect, it } from "vitest";
import type { FechaParcial } from "../../../../src/features/arbol/domain/fecha-parcial.ts";
import { comprobar, propuestaDeducida, type Propuesta } from "../../../../scripts/importar-excel/comprobar.ts";
import type { FichaPropuesta } from "../../../../scripts/importar-excel/fichas.ts";
import type { FilaListado, Hoja } from "../../../../scripts/importar-excel/hoja.ts";
import { deducirParejas } from "../../../../scripts/importar-excel/parejas.ts";
import { deducirProgenitores } from "../../../../scripts/importar-excel/progenitores.ts";
import { clasificarCeldas } from "../../../../scripts/importar-excel/textos.ts";
import { unirFichas } from "../../../../scripts/importar-excel/fichas.ts";
import { ficha, filaListado, hoja, linea, llave } from "../../../utils/hoja-ficticia.ts";

const HOY = "2027-01-02" as FechaParcial;

const persona = (fila: number, nombre: string, datos: Partial<Record<"apellidos" | "nacimiento" | "defuncion", string>> = {}) =>
  ({
    ref: `F${fila}`,
    posicion: `C${fila * 10}`,
    nombre,
    apellidos: datos.apellidos ?? "",
    nacimiento: (datos.nacimiento ?? null) as FechaParcial | null,
    defuncion: (datos.defuncion ?? null) as FechaParcial | null,
  }) satisfies FichaPropuesta;

const pareja = (una: number, otra: number, datos: Partial<Propuesta["parejas"][number]> = {}) =>
  ({ una: `F${una}`, otra: `F${otra}`, tipo: "casados", inicio: null, fin: null, ...datos }) as const;

const hijo = (h: number, progenitor: number) => ({ hijo: `F${h}`, progenitor: `F${progenitor}` }) as const;

const comprobada = (propuesta: Partial<Propuesta>, listado: readonly FilaListado[] = []) =>
  comprobar({ personas: [], progenitores: [], parejas: [], ...propuesta }, listado, HOY);
const claves = (...argumentos: Parameters<typeof comprobada>) => comprobada(...argumentos).map((d) => d.clave);

const conyuge = (fila: number) => filaListado(fila, { papel: "Cónyuge/pareja" });

describe("cónyuge sin pareja (RF-10)", () => {
  it("es una duda, y con pareja no", () => {
    const personas = [persona(2, "Juan"), persona(3, "Marta"), persona(4, "Eva")];
    const listado = [filaListado(2), conyuge(3), conyuge(4)];
    expect(comprobada({ personas, parejas: [pareja(2, 3)] }, listado)).toMatchObject([
      { clave: "ausencia:F4:pareja", motivo: "cónyuge sin pareja", posicion: "C40", implicadas: ["F4"] },
    ]);
  });
});

describe("familiar directo sin progenitores (RF-10)", () => {
  it("es una duda fuera de la primera generación, que es la columna de más a la izquierda", () => {
    const directo = (fila: number, columna: number) => filaListado(fila, { papel: "Familiar directo", columna });
    const personas = [persona(2, "Juan"), persona(3, "Luisa"), persona(4, "Rosa")];
    const listado = [directo(2, 2), directo(3, 4), directo(4, 4)];
    expect(comprobada({ personas, progenitores: [hijo(4, 2)] }, listado)).toMatchObject([
      { clave: "ausencia:F3:progenitores", motivo: "sin progenitores", implicadas: ["F3"] },
    ]);
  });
});

describe("posible persona repetida (RF-10)", () => {
  const juan = (fila: number, nombre: string, apellidos: string, nacimiento: string) =>
    persona(fila, nombre, { apellidos, nacimiento });

  it("mismo nombre, apellidos y nacimiento completo, sin distinguir mayúsculas ni tildes", () => {
    const personas = [juan(2, "Juan", "Róbles", "1867-03-12"), juan(3, "JUAN", "Robles", "1867-03-12")];
    expect(comprobada({ personas })).toMatchObject([
      { clave: "repetida:F2+F3", motivo: "persona repetida", posicion: "C20", implicadas: ["F2", "F3"] },
    ]);
  });

  it("con el nacimiento incompleto no lo es", () => {
    expect(claves({ personas: [juan(2, "Juan", "Robles", "1867"), juan(3, "Juan", "Robles", "1867")] })).toEqual([]);
  });

  it("con otro apellido u otra fecha, tampoco", () => {
    const personas = [juan(2, "Juan", "Robles", "1867-03-12"), juan(3, "Juan", "Gil", "1867-03-12"), juan(4, "Juan", "Robles", "1867-03-13")];
    expect(claves({ personas })).toEqual([]);
  });
});

describe("una regla de la ficha (RF-11)", () => {
  it("es un incumplimiento, con su motivo", () => {
    const personas = [persona(2, "Juan", { nacimiento: "1867", defuncion: "1850" }), persona(3, "Eva", { nacimiento: "2090" })];
    expect(comprobada({ personas })).toMatchObject([
      { clave: "regla:ficha:F2", motivo: "regla", regla: "ficha", detalle: "La defunción es anterior al nacimiento.", implicadas: ["F2"] },
      { clave: "regla:ficha:F3", regla: "ficha", detalle: "El nacimiento es una fecha futura.", implicadas: ["F3"] },
    ]);
  });

  it("sin nombre o con uno demasiado largo, también", () => {
    const personas = [persona(2, ""), persona(3, "a".repeat(101), { apellidos: "b".repeat(101) })];
    expect(comprobada({ personas }).map((d) => d.detalle)).toEqual([
      "No tiene nombre.",
      "El nombre pasa de 100 caracteres. Los apellidos pasan de 100 caracteres.",
    ]);
  });
});

describe("una regla de los progenitores (RF-11)", () => {
  const nacido = (fila: number, nombre: string, nacimiento?: string) => persona(fila, nombre, { nacimiento });

  it("los 12 años: se señala sin quitar nada", () => {
    const propuesta = { personas: [nacido(2, "Juan", "1867"), nacido(3, "Luis", "1870")], progenitores: [hijo(3, 2)] };
    const antes = structuredClone(propuesta);
    expect(comprobada(propuesta)).toMatchObject([
      { clave: "regla:progenitor:F3<F2", regla: "edad mínima", posicion: "C30", implicadas: ["F2", "F3"] },
    ]);
    expect(propuesta).toEqual(antes);
  });

  it("un tercer progenitor, con los dos que ya tiene", () => {
    const personas = [1, 2, 3, 4].map((fila) => nacido(fila, "Juan"));
    expect(comprobada({ personas, progenitores: [hijo(1, 2), hijo(1, 3), hijo(1, 4)] })).toMatchObject([
      { clave: "regla:progenitor:F1<F4", regla: "máximo de progenitores", implicadas: ["F4", "F1", "F2", "F3"] },
    ]);
  });

  it("un ciclo", () => {
    const personas = [nacido(2, "Juan"), nacido(3, "Luis")];
    expect(comprobada({ personas, progenitores: [hijo(3, 2), hijo(2, 3)] })).toMatchObject([
      { clave: "regla:progenitor:F2<F3", regla: "ciclo", implicadas: ["F3", "F2"] },
    ]);
  });
});

describe("una regla de las parejas (RF-11)", () => {
  const con = (fila: number, nacimiento?: string, defuncion?: string) => persona(fila, "Juan", { nacimiento, defuncion });

  it("ascendiente y descendiente", () => {
    const personas = [con(2), con(3)];
    expect(comprobada({ personas, progenitores: [hijo(3, 2)], parejas: [pareja(2, 3)] })).toMatchObject([
      { clave: "regla:pareja:F2+F3", regla: "ascendiente y descendiente", implicadas: ["F2", "F3"] },
    ]);
  });

  it("no coincidieron en vida", () => {
    const personas = [con(2, "1800", "1850"), con(3, "1867")];
    expect(comprobada({ personas, parejas: [pareja(2, 3)] })).toMatchObject([
      { clave: "regla:pareja:F2+F3", regla: "no coincidieron en vida" },
    ]);
  });

  it("las fechas de la relación", () => {
    const personas = [con(2, "1867"), con(3, "1870")];
    const inicio = "1860" as FechaParcial;
    expect(comprobada({ personas, parejas: [pareja(2, 3, { inicio })] })).toMatchObject([
      { regla: "fechas de la relación", detalle: "El inicio es anterior al nacimiento de uno de los dos." },
    ]);
  });

  it("la pareja que sí se admite cuenta para la siguiente", () => {
    const personas = [con(2), con(3)];
    expect(comprobada({ personas, parejas: [pareja(2, 3), pareja(3, 2)] })).toMatchObject([
      { clave: "regla:pareja:F3+F2", regla: "otro vínculo" },
    ]);
  });
});

describe("el límite de fichas (RF-22)", () => {
  const muchas = (cuantas: number) => Array.from({ length: cuantas }, (_, i) => persona(i + 2, "Juan"));

  it("500 fichas caben", () => {
    expect(claves({ personas: muchas(500) })).toEqual([]);
  });

  it("501 no: es un incumplimiento, y sus vínculos se comprueban igual", () => {
    const personas = muchas(501);
    expect(claves({ personas, progenitores: [hijo(502, 2), hijo(2, 502)] })).toEqual([
      "regla:limite",
      "regla:progenitor:F2<F502",
    ]);
    expect(comprobada({ personas })[0]).toMatchObject({ regla: "límite de fichas", detalle: "Son 501 fichas y el árbol admite 500.", implicadas: [] });
  });
});

describe("lo que se propone cargar (RF-11)", () => {
  const dibujada = (nombre: string, fila: number, columna: number) => ficha(columna, fila, nombre);
  const fila = (n: number, nombre: string, filaAnclaje: number, columna: number) =>
    filaListado(n, { nombre, filaAnclaje, columna });

  function propuestaDe(contenido: Partial<Hoja>) {
    const leida = hoja(contenido);
    const union = unirFichas(leida);
    const textos = clasificarCeldas(leida);
    const parejas = deducirParejas(leida, union.fichas);
    return propuestaDeducida(union.fichas, parejas, deducirProgenitores(leida, union.fichas, parejas, textos));
  }

  it("las fichas, las personas en celdas, las parejas aunque sean dudosas y los progenitores de cada hijo", () => {
    const propuesta = propuestaDe({
      fichas: [dibujada("Juan", 80, 3), dibujada("Marta", 92, 3), dibujada("Luisa", 78, 6)],
      listado: [fila(2, "Juan", 80, 3), fila(3, "Marta", 92, 3), fila(4, "Luisa", 78, 6)],
      lineas: [linea(4, 87, 91)],
      llaves: [llave(5, 78, 100)],
      celdas: [{ columna: 6, fila: 95, valor: "Pedro" }],
    });
    expect(propuesta.personas.map((p) => p.nombre)).toEqual(["Juan", "Marta", "Luisa", "Pedro"]);
    expect(propuesta.parejas).toEqual([{ una: "F2", otra: "F3", tipo: "pareja", inicio: null, fin: null }]);
    expect(propuesta.progenitores).toEqual([
      { hijo: "F4", progenitor: "F2" },
      { hijo: "F4", progenitor: "F3" },
      { hijo: "C:F95", progenitor: "F2" },
      { hijo: "C:F95", progenitor: "F3" },
    ]);
  });

  it("quien está en dos llaves lleva solo los de la que se le propone en su duda", () => {
    const propuesta = propuestaDe({
      fichas: [dibujada("Juan", 80, 3), dibujada("Rosa", 100, 3), dibujada("Luisa", 88, 6)],
      listado: [fila(2, "Juan", 80, 3), fila(3, "Rosa", 100, 3), fila(4, "Luisa", 88, 6)],
      llaves: [llave(5, 72, 96), llave(5, 86, 114)],
    });
    expect(propuesta.progenitores).toEqual([{ hijo: "F4", progenitor: "F2" }]);
  });
});
