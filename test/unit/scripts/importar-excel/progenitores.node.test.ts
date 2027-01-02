import { describe, expect, it } from "vitest";
import { unirFichas } from "../../../../scripts/importar-excel/fichas.ts";
import type { Hoja } from "../../../../scripts/importar-excel/hoja.ts";
import { deducirParejas } from "../../../../scripts/importar-excel/parejas.ts";
import { deducirProgenitores } from "../../../../scripts/importar-excel/progenitores.ts";
import { clasificarCeldas } from "../../../../scripts/importar-excel/textos.ts";
import { en, filaListado, ficha, flecha, hoja, linea, llave } from "../../../utils/hoja-ficticia.ts";

// Juan (filas 80 a 86) y Marta (92 a 98) se unen por la columna D; la llave va en la E y los hijos en la F
const persona = (nombre: string, fila: number, columna = 3, papel = "Familiar directo") => ({
  dibujo: ficha(columna, fila, nombre),
  listado: filaListado(fila, { nombre, papel, columna, filaAnclaje: fila }),
});
const juan = persona("Juan", 80);
const marta = persona("Marta", 92, 3, "Cónyuge/pareja");
const luisa = persona("Luisa", 78, 6);
const pedro = persona("Pedro", 94, 6);

const escena = (personas: readonly ReturnType<typeof persona>[], contenido: Partial<Hoja> = {}) =>
  hoja({
    fichas: personas.map((p) => p.dibujo),
    listado: personas.map((p) => p.listado),
    lineas: [linea(4, 87, 91)],
    llaves: [llave(5, 78, 100)],
    ...contenido,
  });

const deducir = (personas: readonly ReturnType<typeof persona>[], contenido: Partial<Hoja> = {}) => {
  const leida = escena(personas, contenido);
  const { fichas } = unirFichas(leida);
  return deducirProgenitores(leida, fichas, deducirParejas(leida, fichas), clasificarCeldas(leida));
};

const vinculos = ({ familias }: ReturnType<typeof deducir>) =>
  familias.flatMap((f) => f.hijos.map((h) => [h.ref, f.progenitores.join("+"), h.reparos.length === 0]));

describe("pareja, llave y dos hijos (RF-7)", () => {
  it("son hijos de los dos, y los vínculos son claros", () => {
    const resultado = deducir([juan, marta, luisa, pedro]);
    expect(vinculos(resultado)).toEqual([
      ["F78", "F80+F92", true],
      ["F94", "F80+F92", true],
    ]);
    expect(resultado.familias).toMatchObject([
      {
        posicion: "E78",
        base: "La llave sale de la pareja formada por Juan y Marta.",
      },
    ]);
    expect(resultado.dudas).toEqual([]);
  });
});

describe("un solo hijo, o una sola persona de la que sale", () => {
  it("una flecha sin llave va de la pareja a su único hijo", () => {
    const resultado = deducir([juan, marta, persona("Luisa", 86, 8)], {
      llaves: [],
      lineas: [linea(4, 87, 91), flecha([4, 89], [7, 89])],
    });
    expect(vinculos(resultado)).toEqual([["F86", "F80+F92", true]]);
    expect(resultado.familias).toMatchObject([
      { posicion: "D89", base: "La flecha sale de la pareja formada por Juan y Marta." },
    ]);
  });

  it("una llave que sale de una persona sin pareja: los hijos son solo de ella", () => {
    const resultado = deducir([persona("Juan", 86), luisa], { lineas: [], llaves: [llave(5, 70, 108)] });
    expect(vinculos(resultado)).toEqual([["F78", "F86", true]]);
    expect(resultado.familias[0]?.base).toBe("La llave sale solo de Juan, sin pareja.");
  });

  it("si la línea de la persona va a un recuadro vacío, los hijos son solo de ella", () => {
    const vacio = { desde: en(3, 92), hasta: en(4, 98) };
    const resultado = deducir([juan, luisa], { recuadros: [vacio] });
    expect(vinculos(resultado)).toEqual([["F78", "F80", true]]);
    expect(resultado.familias[0]?.base).toBe("La llave sale solo de Juan, sin pareja.");
  });

  it("una flecha dentro de la llave apunta a un hijo: no es otra familia", () => {
    const resultado = deducir([juan, marta, luisa], {
      lineas: [linea(4, 87, 91), flecha([5, 81], [6, 81])],
    });
    expect(resultado.familias).toHaveLength(1);
  });
});

// Rosa, segunda pareja posible: Juan queda entre Marta, debajo, y Rosa, encima
const rosa = persona("Rosa", 68, 3, "Cónyuge/pareja");
const DOS_PAREJAS = { lineas: [linea(4, 75, 79), linea(4, 87, 91)], llaves: [llave(5, 74, 96)] };

describe("dudas de progenitores (RF-9)", () => {
  it("una llave que puede salir de dos parejas: duda con las dos alternativas", () => {
    const resultado = deducir([rosa, juan, marta, persona("Luisa", 82, 6)], DOS_PAREJAS);
    expect(vinculos(resultado)).toEqual([["F82", "F68+F80", false]]);
    expect(resultado.familias[0]?.alternativas).toEqual([
      ["F68", "F80"],
      ["F80", "F92"],
    ]);
    expect(resultado.dudas).toEqual([
      {
        clave: "progenitores:F82",
        motivo: "progenitores",
        posicion: "F82",
        detalle:
          "¿De quién es hijo o hija Luisa? La llave puede salir de varios sitios. Puede ser: de Rosa y Juan; o de Juan y Marta. Se propone de Rosa y Juan.",
      },
    ]);
  });

  it("un hijo que está en dos llaves: una sola duda con las dos", () => {
    const resultado = deducir([juan, marta, persona("Eva", 100), persona("Ana", 112, 3, "Cónyuge/pareja"), persona("Luisa", 95, 6)], {
      lineas: [linea(4, 87, 91), linea(4, 107, 111)],
      llaves: [llave(5, 78, 100), llave(5, 94, 118)],
    });
    expect(vinculos(resultado)).toEqual([
      ["F95", "F80+F92", false],
      ["F95", "F100+F112", false],
    ]);
    expect(resultado.dudas).toMatchObject([
      {
        clave: "progenitores:F95",
        detalle:
          "¿De quién es hijo o hija Luisa? Está dentro de dos llaves. Puede ser: de Juan y Marta; o de Eva y Ana. Se propone de Juan y Marta.",
      },
    ]);
  });

  it("una llave sin origen: duda, y se propone sin progenitores", () => {
    const resultado = deducir([luisa], { lineas: [] });
    expect(vinculos(resultado)).toEqual([["F78", "", false]]);
    expect(resultado.dudas).toMatchObject([
      { detalle: "¿De quién es hijo o hija Luisa? La llave no sale de ninguna pareja ni persona. Se propone dejarlo sin progenitores." },
    ]);
  });

  it("si la línea de la pareja pasa a la altura de la llave pero su centro queda lejos, es una duda", () => {
    const lejana = persona("Marta", 140, 3, "Cónyuge/pareja");
    const resultado = deducir([juan, lejana, luisa], { lineas: [linea(4, 87, 139)] });
    expect(vinculos(resultado)).toEqual([["F78", "F80+F140", false]]);
    expect(resultado.dudas[0]?.detalle).toContain("La llave queda lejos del centro de la pareja.");
  });

  it("si la llave sale de recuadros vacíos, no hay duda ni progenitores", () => {
    const recuadro = (fila: number) => ({ desde: en(3, fila), hasta: en(4, fila + 6) });
    const resultado = deducir([luisa], { recuadros: [recuadro(80), recuadro(92)] });
    expect([vinculos(resultado), resultado.dudas]).toEqual([[["F78", "", true]], []]);
  });
});

describe("quién es hijo dentro de una llave", () => {
  const conyuge = persona("Eva", 90, 6, "Cónyuge/pareja");

  it("la pareja de un hijo no es hija", () => {
    const resultado = deducir([juan, marta, luisa, conyuge], { lineas: [linea(4, 87, 91), linea(7, 85, 89)] });
    expect(vinculos(resultado)).toEqual([["F78", "F80+F92", true]]);
  });

  it("un cónyuge cuya pareja no está en la llave es hijo: así se dibuja la familia del cónyuge", () => {
    const pareja = persona("Luis", 104, 6);
    const resultado = deducir([juan, marta, persona("Eva", 92, 6, "Cónyuge/pareja"), pareja], {
      lineas: [linea(4, 87, 91), linea(7, 99, 103)],
      llaves: [llave(5, 78, 96)],
    });
    expect(vinculos(resultado)).toEqual([["F92", "F80+F92", true]]);
  });

  it("un cónyuge que solo cae cerca de la llave, y tiene pareja fuera, no es hijo", () => {
    const resultado = deducir([juan, marta, luisa, persona("Eva", 96, 6, "Cónyuge/pareja"), persona("Luis", 108, 6)], {
      lineas: [linea(4, 87, 91), linea(7, 103, 107)],
      llaves: [llave(5, 78, 96)],
    });
    expect(vinculos(resultado)).toEqual([["F78", "F80+F92", true]]);
  });

  it("un cónyuge según el listado y sin pareja dibujada, es duda", () => {
    const resultado = deducir([juan, marta, conyuge]);
    expect(resultado.dudas[0]?.detalle).toContain("Según el listado es cónyuge, pero no está unido a nadie.");
  });

  it("dos familiares directos unidos entre sí en la llave: duda los dos", () => {
    const resultado = deducir([juan, marta, luisa, persona("Pedro", 90, 6)], {
      lineas: [linea(4, 87, 91), linea(7, 85, 89)],
    });
    expect(resultado.dudas.map((d) => d.clave)).toEqual(["progenitores:F78", "progenitores:F90"]);
  });

  it("su pareja que cae justo fuera de la llave no se cuenta", () => {
    const resultado = deducir([juan, marta, persona("Luisa", 92, 6), persona("Pedro", 99, 6)], {
      lineas: [linea(4, 87, 91), linea(7, 97, 99)],
    });
    expect(vinculos(resultado)).toEqual([["F92", "F80+F92", true]]);
  });

  it("un hijo que sobresale hasta tres filas de la llave sigue siendo hijo", () => {
    const resultado = deducir([juan, marta, persona("Luisa", 100, 6)]);
    expect(vinculos(resultado)).toEqual([["F100", "F80+F92", true]]);
  });

  it("los nietos, en su propia llave y más a la derecha, no son hijos de la primera", () => {
    const resultado = deducir([juan, marta, luisa, persona("Eva", 90, 6, "Cónyuge/pareja"), persona("Ana", 82, 9)], {
      llaves: [llave(5, 78, 100), llave(8, 74, 96)],
      lineas: [linea(4, 87, 91), linea(7, 85, 89)],
    });
    expect(vinculos(resultado)).toEqual([
      ["F78", "F80+F92", true],
      ["F82", "F78+F90", true],
    ]);
  });

  it("una ficha a dos columnas de la llave que sobresale de ella no es hija", () => {
    const resultado = deducir([juan, marta, persona("Luisa", 76, 7)]);
    expect(vinculos(resultado)).toEqual([]);
  });

  it("una punta de llave con desplazamiento cuenta como la columna siguiente", () => {
    const desplazada = { desde: { ...en(4, 78), dx: 700000 }, hasta: en(5, 100) };
    const resultado = deducir([juan, marta, luisa], { llaves: [desplazada] });
    expect(resultado.familias).toMatchObject([{ posicion: "D78", hijos: [{ ref: "F78" }] }]);
    expect(vinculos(resultado)).toHaveLength(1);
  });
});

const celda = (fila: number, valor: Hoja["celdas"][number]["valor"], columna = 6) => ({ columna, fila, valor });
const enTexto = (celdas: Hoja["celdas"], contenido: Partial<Hoja> = {}) => deducir([juan, marta], { celdas, ...contenido });

describe("personas escritas como texto (RF-32)", () => {
  it("un nombre solo en la llave es una persona, hija de los dos, con su duda", () => {
    const resultado = enTexto([celda(84, "Pedro")]);
    expect(resultado.personas).toEqual([
      { ref: "C:F84", posicion: "F84", nombre: "Pedro", apellidos: "", nacimiento: null, defuncion: null },
    ]);
    expect(vinculos(resultado)).toEqual([["C:F84", "F80+F92", true]]);
    expect(resultado.dudas).toEqual([
      {
        clave: "persona:C:F84",
        motivo: "persona en texto",
        posicion: "F84",
        detalle: "¿Se carga como persona lo que hay escrito en la celda? Se propone nombre «Pedro», sin apellidos ni fechas.",
      },
    ]);
    expect(resultado.celdasUsadas).toEqual(["F84"]);
  });

  it("nombre, apellidos y fecha en celdas contiguas son una persona", () => {
    const resultado = enTexto([celda(84, "Eva"), celda(85, "Mar Rey"), celda(86, "05-11-1890")]);
    expect(resultado.personas).toMatchObject([{ nombre: "Eva", apellidos: "Mar Rey", nacimiento: "1890-11-05" }]);
    expect(resultado.dudas).toHaveLength(1);
    expect(resultado.celdasUsadas).toEqual(["F84", "F85", "F86"]);
  });

  it("varias celdas seguidas con nombre y apellidos son una persona cada una, sin separar apellidos", () => {
    const resultado = enTexto([celda(84, "Eva Mar Rey"), celda(85, "Pedro Mar Rey")]);
    expect(resultado.personas.map((p) => [p.nombre, p.apellidos])).toEqual([
      ["Eva Mar Rey", ""],
      ["Pedro Mar Rey", ""],
    ]);
  });

  it("una fecha que no se entiende tiene su propia duda", () => {
    const resultado = enTexto([celda(84, "Eva"), celda(85, "05-11-90")]);
    expect(resultado.dudas.map((d) => d.clave)).toEqual(["persona:C:F84", "fecha:C:F84:nacimiento"]);
  });

  it("al final de una flecha sin llave también es una persona", () => {
    const resultado = enTexto([celda(89, "Pedro", 8)], {
      llaves: [],
      lineas: [linea(4, 87, 91), flecha([4, 89], [7, 89])],
    });
    expect(vinculos(resultado)).toEqual([["C:H89", "F80+F92", true]]);
  });

  it.each([
    ["fuera de toda llave", celda(84, "Pedro", 12)],
    ["con cifras", celda(84, "Pedro 12 bis")],
    ["de la leyenda", celda(10, "Pedro")],
  ])("un texto %s no es una persona", (_caso, texto) => {
    const resultado = enTexto([texto], { separador: 71 });
    expect([resultado.personas, resultado.celdasUsadas]).toEqual([[], []]);
  });

  it("lo que se escribe entre las dos de una pareja no es una persona", () => {
    const resultado = enTexto([celda(89, "Juntos", 4)], { llaves: [llave(4, 78, 100)] });
    expect(resultado.personas).toEqual([]);
  });
});

describe("una llave muy larga sobre la línea de una sola pareja", () => {
  // La unión va de la fila 80 a la 606 y la punta de la llave cae en la 210, lejos de su centro
  const lejos = persona("Marta", 600, 3, "Cónyuge/pareja");
  const hijos = (llaves: Hoja["llaves"], lineas = [linea(4, 87, 599)]) =>
    deducir([juan, lejos, luisa], { lineas, llaves });

  it("es clara aunque el centro de la pareja quede lejos", () => {
    const resultado = hijos([llave(5, 70, 350)]);
    expect(vinculos(resultado)).toEqual([["F78", "F80+F600", true]]);
    expect(resultado.dudas).toEqual([]);
  });

  it("si la punta no toca la línea, sino una de las fichas, sigue siendo duda", () => {
    const resultado = hijos([llave(5, 60, 106)]);
    expect(vinculos(resultado)).toEqual([["F78", "F80+F600", false]]);
  });

  it("si a esa altura pasan las líneas de dos parejas, sigue siendo duda", () => {
    const otra = [persona("Eva", 150, 1), persona("Ana", 500, 1, "Cónyuge/pareja")];
    const resultado = deducir([juan, lejos, luisa, ...otra], {
      lineas: [linea(4, 87, 599), linea(2, 157, 499)],
      llaves: [llave(5, 70, 350)],
    });
    expect(vinculos(resultado).map((v) => v[2])).toEqual([false]);
  });
});

describe("celdas seguidas de una palabra", () => {
  it("sin una línea de nacimiento debajo, son una persona cada una", () => {
    const resultado = enTexto([celda(84, "Pedro"), celda(85, "Eva"), celda(86, "Ana")]);
    expect(resultado.personas.map((p) => [p.nombre, p.apellidos])).toEqual([
      ["Pedro", ""],
      ["Eva", ""],
      ["Ana", ""],
    ]);
  });

  it("con su línea de nacimiento debajo, son una ficha escrita en celdas", () => {
    const resultado = enTexto([celda(84, "Eva"), celda(85, "Mar"), celda(86, "Rey"), celda(87, "n/. 05-11-1890")]);
    expect(resultado.personas).toMatchObject([{ nombre: "Eva", apellidos: "Mar Rey", nacimiento: "1890-11-05" }]);
  });
});

describe("nombre completo en una sola celda", () => {
  const conApellidos = (p: ReturnType<typeof persona>, apellidos: string) => ({
    ...p,
    listado: { ...p.listado, apellidos },
    dibujo: { ...p.dibujo, lineas: [`${p.listado.nombre} ${apellidos}`] },
  });
  const padre = conApellidos(juan, "Robles Gil");
  const madre = conApellidos(marta, "de la Mar Rey");
  const escrita = (texto: string, mas: readonly ReturnType<typeof persona>[] = []) =>
    deducir([padre, madre, ...mas], { celdas: [celda(84, texto)] });
  const separada = (resultado: ReturnType<typeof deducir>) =>
    resultado.personas.map((p) => [p.nombre, p.apellidos]);

  it.each([
    ["Eva Robles de la Mar", "Eva", "Robles de la Mar"],
    ["Eva María ROBLES DE LA MAR.", "Eva María", "ROBLES DE LA MAR"],
    ["Eva de la Mar Robles", "Eva", "de la Mar Robles"],
    ["Eva Robles", "Eva", "Robles"],
    ["Eva Róbles de la Már", "Eva", "Róbles de la Már"],
  ])("«%s» se separa porque coincide con sus progenitores", (texto, nombre, apellidos) => {
    expect(separada(escrita(texto))).toEqual([[nombre, apellidos]]);
  });

  it("se separa si los apellidos son los de un hermano", () => {
    const hermano = conApellidos(persona("Luis", 94, 6), "Sol Paz");
    expect(separada(escrita("Eva Sol Paz", [hermano]))).toEqual([["Eva", "Sol Paz"]]);
  });

  it.each(["Eva Sol Paz", "Eva Sol Robles", "Robles de la Mar"])("«%s» no está claro: todo queda en nombre", (texto) => {
    const resultado = escrita(texto);
    expect(separada(resultado)).toEqual([[texto, ""]]);
    expect(resultado.dudas[0]?.detalle).toContain(
      "No se separan nombre y apellidos porque no coinciden con los de sus progenitores ni hermanos: queda todo en el nombre.",
    );
  });

  it("si el listado trae a los progenitores sin separar, valen cuando cuadran los dos a la vez", () => {
    const enteros = [persona("Juan Robles", 80), persona("Marta Rey", 92, 3, "Cónyuge/pareja")];
    const conTexto = (texto: string) => separada(deducir(enteros, { celdas: [celda(84, texto)] }));
    expect(conTexto("Eva Robles Rey")).toEqual([["Eva", "Robles Rey"]]);
    expect(conTexto("Eva Robles Sol")).toEqual([["Eva Robles Sol", ""]]);
    expect(conTexto("Eva Robles")).toEqual([["Eva Robles", ""]]);
  });

  it("no se separa si no está claro de quién es hijo", () => {
    const resultado = deducir([padre, madre], { celdas: [celda(84, "Eva Robles")], lineas: [] });
    expect(separada(resultado)).toEqual([["Eva Robles", ""]]);
  });

  it("una sola palabra queda sin apellidos y sin ese aviso", () => {
    const resultado = escrita("Eva");
    expect(separada(resultado)).toEqual([["Eva", ""]]);
    expect(resultado.dudas[0]?.detalle).not.toContain("No se separan");
  });
});
