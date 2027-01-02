import { describe, expect, it } from "vitest";
import { deducirApellidos } from "../../../../scripts/importar-excel/deducir-apellidos.ts";
import type { FichaPropuesta } from "../../../../scripts/importar-excel/fichas.ts";
import type { Referencia } from "../../../../scripts/importar-excel/tipos.ts";

// Todos los nombres son inventados
const persona = (ref: Referencia, nombre: string, apellidos = ""): FichaPropuesta => ({
  ref,
  posicion: "A1",
  nombre,
  apellidos,
  nacimiento: null,
  defuncion: null,
});

const familia = (progenitores: Referencia[], hijos: Referencia[], reparos: string[] = []) => ({
  progenitores,
  hijos: hijos.map((ref) => ({ ref, reparos })),
});

const juan = persona("F1", "Juan", "Robles Mar");
const marta = persona("F2", "Marta", "Sol Vega");
const PADRES: Referencia[] = ["F1", "F2"];

const deducidos = (...args: Parameters<typeof deducirApellidos>) =>
  Object.fromEntries(
    Array.from(deducirApellidos(...args).deducidos, ([ref, d]) => [ref, [d.nombre, d.apellidos, d.via]]),
  );

describe("un hermano de los dos mismos progenitores lo aclara", () => {
  it("se copian los apellidos que cuadran con ambos", () => {
    const personas = [juan, marta, persona("F3", "Luisa", "Robles Sol"), persona("F4", "Pedro")];
    expect(deducidos(personas, [familia(PADRES, ["F3", "F4"])])).toEqual({
      F4: ["Pedro", "Robles Sol", "hermano"],
    });
  });
});

describe("el hermano ha de cuadrar con los dos", () => {
  it("cuadra aunque el listado deje parte de los apellidos en el nombre, sin guion o con tildes", () => {
    const padre = persona("F1", "Juan Robles-Alto", "Mar");
    const madre = persona("F2", "Marta", "Gil-Sol Vega");
    const personas = [padre, madre, persona("F3", "Luisa Róbles Alto Gil Sol"), persona("F4", "Pedro")];
    expect(deducidos(personas, [familia(PADRES, ["F3", "F4"])]).F4).toEqual(["Pedro", "Robles-Alto Gil-Sol", "hermano"]);
  });

  it("si solo cuadra con uno, no se copian: se propone lo del hermano", () => {
    const personas = [juan, persona("F2", "Marta"), persona("F3", "Luisa", "Robles Luz"), persona("F4", "Pedro")];
    const { deducidos, sinDeducir } = deducirApellidos(personas, [familia(PADRES, ["F3", "F4"])]);
    expect(deducidos.size).toBe(0);
    expect(sinDeducir).toContainEqual({ ref: "F4", motivo: "no se sabe cuál es el padre", propuesta: "«Robles Luz»" });
  });

  it("si dos hermanos no coinciden entre sí, no se elige", () => {
    const personas = [juan, marta, persona("F3", "Luisa", "Robles Sol"), persona("F5", "Ana", "Sol Robles"), persona("F4", "Pedro")];
    const { deducidos, sinDeducir } = deducirApellidos(personas, [familia(PADRES, ["F3", "F4", "F5"])]);
    expect(deducidos.size).toBe(0);
    expect(sinDeducir).toContainEqual({ ref: "F4", motivo: "los hermanos no coinciden", propuesta: "«Robles Sol» o «Sol Robles»" });
  });
});

describe("sin hermano que lo aclare", () => {
  // Rosa es la otra pareja del padre o de la madre: su hija dice quién es quién
  const rosa = persona("F5", "Rosa", "Paz Lima");
  const ana = (apellidos: string) => persona("F6", "Ana", apellidos);
  const pedro = persona("F4", "Pedro");
  const familias = [familia(PADRES, ["F4"]), familia(["F1", "F5"], ["F6"])];

  it("otro hijo del progenitor dice que es el padre: primero el suyo", () => {
    const resultado = deducidos([juan, marta, rosa, pedro, ana("Robles Paz")], familias);
    expect(resultado.F4).toEqual(["Pedro", "Robles Sol", "padre y madre"]);
  });

  it("otro hijo dice que es la madre: su apellido va detrás", () => {
    const resultado = deducidos([juan, marta, rosa, pedro, ana("Paz Robles")], familias);
    expect(resultado.F4).toEqual(["Pedro", "Sol Robles", "padre y madre"]);
  });

  it("sin nada que diga quién es el padre, no se rellena: se proponen los dos órdenes", () => {
    const { deducidos, sinDeducir } = deducirApellidos([juan, marta, pedro], [familias[0]!]);
    expect(deducidos.size).toBe(0);
    expect(sinDeducir).toEqual([
      { ref: "F4", motivo: "no se sabe cuál es el padre", propuesta: "«Robles Sol» o «Sol Robles»" },
    ]);
  });
});

describe("cuándo no se deduce", () => {
  const sinDeducirDe = (personas: FichaPropuesta[], familias: Parameters<typeof deducirApellidos>[1]) => {
    const resultado = deducirApellidos(personas, familias);
    expect(resultado.deducidos.size).toBe(0);
    return resultado.sinDeducir.map((s) => [s.ref, s.motivo]);
  };
  const luisa = persona("F3", "Luisa", "Robles Sol");
  const pedro = persona("F4", "Pedro");

  it("sin progenitores, o con uno solo", () => {
    const personas = [juan, pedro, persona("F5", "Ana")];
    expect(sinDeducirDe(personas, [familia(["F1"], ["F4"])])).toEqual([
      ["F4", "un solo progenitor"],
      ["F5", "sin progenitores"],
    ]);
  });

  it("con progenitores dudosos: con reparos, o en dos familias distintas", () => {
    const personas = [juan, marta, persona("F5", "Rosa", "Paz"), luisa, pedro];
    const conReparos = [familia(PADRES, ["F3"]), familia(PADRES, ["F4"], ["Está dentro de dos llaves."])];
    const dosFamilias = [familia(PADRES, ["F3", "F4"]), familia(["F1", "F5"], ["F4"])];
    expect(sinDeducirDe(personas, conReparos)).toContainEqual(["F4", "progenitores dudosos"]);
    expect(sinDeducirDe(personas, dosFamilias)).toContainEqual(["F4", "progenitores dudosos"]);
  });

  it("los apellidos que ya existen no se tocan", () => {
    const resultado = deducirApellidos(
      [juan, marta, luisa, persona("F4", "Pedro", "Otro")],
      [familia(PADRES, ["F3", "F4"])],
    );
    expect([resultado.deducidos.size, resultado.sinDeducir.map((s) => s.ref)]).toEqual([0, []]);
  });
});

describe("apellidos que ya están en el nombre, y cadenas", () => {
  it("si el nombre ya termina en uno de cada progenitor, se separan sin repetirlos", () => {
    const personas = [juan, marta, persona("F4", "Pedro José Robles Sol")];
    expect(deducidos(personas, [familia(PADRES, ["F4"])]).F4).toEqual(["Pedro José", "Robles Sol", "en el nombre"]);
  });

  it("si el nombre lleva un apellido conocido que no cuadra con los dos, no se añade nada", () => {
    const personas = [juan, marta, persona("F3", "Luisa", "Robles Sol"), persona("F4", "Pedro Mar")];
    const { deducidos, sinDeducir } = deducirApellidos(personas, [familia(PADRES, ["F3", "F4"])]);
    expect(deducidos.size).toBe(0);
    expect(sinDeducir.map((s) => [s.ref, s.motivo])).toContainEqual(["F4", "el nombre ya lleva apellidos que no cuadran"]);
  });

  it("lo deducido a un progenitor sirve para sus hijos, aunque vayan antes en la lista", () => {
    const eva = persona("F7", "Eva");
    const hugo = persona("F8", "Hugo", "Robles Paz");
    const ines = persona("F9", "Inés");
    const personas = [eva, ines, hugo, persona("F6", "Rosa", "Paz Lima"), persona("F4", "Pedro"), juan, marta,
      persona("F3", "Luisa", "Robles Sol")];
    const familias = [familia(["F4", "F6"], ["F7", "F8"]), familia(PADRES, ["F3", "F4"])];
    const resultado = deducidos(personas, familias);
    expect(resultado.F4).toEqual(["Pedro", "Robles Sol", "hermano"]);
    expect(resultado.F7).toEqual(["Eva", "Robles Paz", "hermano"]);
  });

  it("cada deducción dice en qué se basa", () => {
    const personas = [juan, marta, persona("F3", "Luisa", "Robles Sol"), persona("F4", "Pedro")];
    const { deducidos } = deducirApellidos(personas, [familia(PADRES, ["F3", "F4"])]);
    expect(deducidos.get("F4")?.base).toBe("Los mismos que su hermano o hermana Luisa.");
  });
});
