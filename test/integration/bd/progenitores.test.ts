// Reglas de los progenitores en Postgres (plan 002: P15; RF-21 y RF-30; plan 004: P5; RF-14).
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { CASOS_DE_PROGENITORES, separar, separarPar, type CasoProgenitores, type Vinculo } from "../../casos/progenitores";
import { ejecutarSql } from "../soporte/sql";
import { arbolDe, cuentaCompleta, hacerMiembro, parejaDe, personaEn, progenitorDe, type Cuenta } from "../soporte/arboles";

let ana: Cuenta;
beforeAll(async () => {
  ana = await cuentaCompleta();
});

/** Un árbol con las personas y los vínculos de partida, montado con SQL de administración. */
function partida({ personas, rotulos = {}, filiaciones, parejas = [] }: Omit<CasoProgenitores, "caso" | "operacion" | "resultado">) {
  const arbol = arbolDe(ana, "Familia Robles");
  const ids = new Map(
    Object.entries(personas).map(([clave, nacimiento]) => {
      const { nombre = clave, apellidos = "" } = rotulos[clave] ?? {};
      const id = personaEn(arbol, nombre, nacimiento);
      if (apellidos) ejecutarSql("update public.personas set apellidos = :'apellidos' where id = :'id';", { id, apellidos });
      return [clave, id];
    }),
  );
  // Quien no está en el árbol es un id que no existe
  const id = (nombre: string) => ids.get(nombre) ?? ids.set(nombre, randomUUID()).get(nombre)!;
  const fila = (vinculo: Vinculo) => {
    const [progenitor, hijo] = separar(vinculo);
    return { arbol_id: arbol, hijo_id: id(hijo), progenitor_id: id(progenitor) };
  };
  for (const vinculo of filiaciones) progenitorDe(arbol, fila(vinculo).hijo_id, fila(vinculo).progenitor_id);
  for (const par of parejas) {
    const [una, otra] = separarPar(par);
    parejaDe(arbol, id(una), id(otra));
  }
  return { arbol, id, fila };
}

async function estado(arbol: string) {
  const personas = await ana.cliente.from("personas").select("nombre, nacimiento").eq("arbol_id", arbol).order("id");
  const filiaciones = await ana.cliente.from("filiaciones").select("hijo_id, progenitor_id").eq("arbol_id", arbol).order("hijo_id").order("progenitor_id");
  return { personas: personas.data, filiaciones: filiaciones.data };
}

/** Lo mismo que hace un Propietario con peticiones directas. */
function operar({ id, fila }: ReturnType<typeof partida>, operacion: CasoProgenitores["operacion"]) {
  if ("anadir" in operacion) return ana.cliente.from("filiaciones").insert(fila(operacion.anadir));
  const { editar, nombre = editar, nacimiento, defuncion = "" } = operacion;
  return ana.cliente.from("personas").update({ nombre, nacimiento, defuncion }).eq("id", id(editar));
}

describe("las reglas de los progenitores, en Postgres", () => {
  it.each(CASOS_DE_PROGENITORES)("$caso", async (caso) => {
    const arbol = partida(caso);
    const antes = await estado(arbol.arbol);

    const { error } = await operar(arbol, caso.operacion);

    const despues = await estado(arbol.arbol);
    if (caso.resultado === "guardado") {
      expect(error).toBeNull();
      expect(despues).not.toEqual(antes);
      return;
    }
    expect(error?.message).toBeOneOf([...caso.resultado.rechazada]);
    expect(despues).toEqual(antes);
    if (error?.message === "edad_minima" && "editar" in caso.operacion) {
      // El detalle lleva los dos id, para poder nombrarlos
      const pares = caso.resultado.vinculos!.map((vinculo) => `${arbol.fila(vinculo).progenitor_id} ${arbol.fila(vinculo).hijo_id}`);
      expect(error.details).toBeOneOf(pares);
    }
    if (caso.resultado.pareja) {
      // El detalle lleva los dos id de la misma pareja que nombra la aplicación
      expect(error?.details?.split(" ").sort()).toEqual(separarPar(caso.resultado.pareja).map(arbol.id).sort());
    }
  });
});

describe("personas de árboles distintos", () => {
  it("se rechazan como ficha no disponible, aunque sea miembro de los dos (RF-21)", async () => {
    const robles = arbolDe(ana, "Familia Robles");
    const pedro = await cuentaCompleta();
    const mar = arbolDe(pedro, "Familia Mar");
    hacerMiembro(mar, ana, "editor");
    const juan = personaEn(robles, "Juan");
    const enMar = personaEn(mar, "Pedro");
    const motivo = async (arbol_id: string, hijo_id: string, progenitor_id: string) =>
      (await ana.cliente.from("filiaciones").insert({ arbol_id, hijo_id, progenitor_id })).error?.message;

    const motivos = [await motivo(robles, juan, enMar), await motivo(mar, juan, enMar), await motivo(robles, enMar, juan)];

    expect(motivos).toEqual(["ficha_no_disponible", "ficha_no_disponible", "ficha_no_disponible"]);
    expect((await estado(robles)).filiaciones).toEqual([]);
  });
});

describe("varias filas en una sola petición", () => {
  const familia = { personas: { Ana: "1867", Luis: "1840", Eva: "", Juan: "" }, filiaciones: [] };

  it.each([
    ["tres progenitores", ["Luis > Ana", "Eva > Ana", "Juan > Ana"], "maximo_progenitores"],
    ["un ciclo", ["Luis > Ana", "Ana > Luis"], "ciclo"],
    ["el mismo vínculo dos veces", ["Eva > Ana", "Eva > Ana"], "vinculo_repetido"],
  ] as const)("con %s, cada fila ve las anteriores y no se guarda ninguna", async (_, vinculos, motivo) => {
    const arbol = partida(familia);

    const { error } = await ana.cliente.from("filiaciones").insert(vinculos.map(arbol.fila));

    expect(error?.message).toBe(motivo);
    expect((await estado(arbol.arbol)).filiaciones).toEqual([]);
  });

  it("dar la misma fecha a progenitor e hijo a la vez no se salta los 12 años", async () => {
    const arbol = partida({ personas: { Ana: "1867", Luis: "1840" }, filiaciones: ["Luis > Ana"] });
    const antes = await estado(arbol.arbol);

    const { error } = await ana.cliente.from("personas").update({ nacimiento: "1850" }).eq("arbol_id", arbol.arbol);

    expect(error?.message).toBe("edad_minima");
    expect(await estado(arbol.arbol)).toEqual(antes);
  });
});

// P15: el trigger se ejecuta antes que RLS. Si validara a cualquiera, el motivo diría cómo es un árbol ajeno.
describe("a quien no puede escribir en el árbol, el rechazo no le revela nada", () => {
  const SIN_PERMISO = "42501";

  it.each([
    ["sin ser miembro", null],
    ["siendo Lector", "lector" as const],
  ])("%s, da igual el motivo que tendría", async (_, rol) => {
    const luis = await cuentaCompleta();
    const arbol = partida({ personas: { Ana: "1867", Luis: "1900", Eva: "" }, filiaciones: ["Eva > Ana"] });
    if (rol) hacerMiembro(arbol.arbol, luis, rol);
    parejaDe(arbol.arbol, arbol.id("Ana"), arbol.id("Luis"));
    // El último emparentaría en línea a la pareja
    const vinculos = ["Eva > Ana", "Ana > Eva", "Ana > Ana", "Luis > Ana", "Nadie > Ana", "Ana > Luis"] as const;

    const codigos = [];
    for (const vinculo of vinculos) {
      codigos.push((await luis.cliente.from("filiaciones").insert(arbol.fila(vinculo))).error?.code);
    }
    const edicion = await luis.cliente.from("personas").update({ nacimiento: "1800" }).eq("id", arbol.id("Eva")).select("id");

    expect(codigos).toEqual(vinculos.map(() => SIN_PERMISO));
    expect(edicion.error).toBeNull();
    expect(edicion.data).toEqual([]);
  });
});
