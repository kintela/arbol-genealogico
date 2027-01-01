// Reglas de las parejas en Postgres (plan 004: P2 y P3; RF-31).
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { APELLIDOS, CASOS_DE_CAMBIOS, CASOS_DE_FICHAS, CASOS_DE_PAREJAS, rotuloDe, type CasoParejas } from "../../casos/parejas";
import { separar } from "../../casos/progenitores";
import { arbolDe, cuentaCompleta, hacerMiembro, parOrdenado, personaEn, progenitorDe, type Cuenta } from "../soporte/arboles";
import { ejecutarSql } from "../soporte/sql";

let ana: Cuenta;
beforeAll(async () => {
  ana = await cuentaCompleta();
});

/** Un árbol con las personas, los vínculos y las parejas de partida, montado con SQL de administración. */
function partida({ rotulos, fechas = {}, filiaciones = [], parejas = [] }: Partial<CasoParejas>) {
  const arbol = arbolDe(ana, "Familia Robles");
  const ids = new Map(
    Object.keys(APELLIDOS).map((clave) => {
      const { nombre, apellidos } = rotuloDe(clave, rotulos);
      const id = personaEn(arbol, nombre, fechas[clave]?.nacimiento);
      ejecutarSql("update public.personas set apellidos = :'apellidos', defuncion = :'defuncion' where id = :'id';", {
        id,
        apellidos,
        defuncion: fechas[clave]?.defuncion ?? "",
      });
      return [clave, id];
    }),
  );
  const id = (nombre: string) => ids.get(nombre)!;
  for (const vinculo of filiaciones) {
    const [progenitor, hijo] = separar(vinculo);
    progenitorDe(arbol, id(hijo), id(progenitor));
  }
  // Sin triggers, porque algún caso parte de algo que ya no se puede guardar. La tabla sigue sin admitir a alguien
  // consigo mismo: esa pareja solo sirve para el orden de motivos del dominio
  for (const { entre: [una, otra], tipo, inicio = "", fin = "" } of parejas.filter(({ entre }) => entre[0] !== entre[1])) {
    ejecutarSql(
      "set session_replication_role = replica;" +
        "insert into public.parejas (arbol_id, persona_a_id, persona_b_id, tipo, inicio, fin) " +
        "values (:'arbol', :'persona_a_id', :'persona_b_id', :'tipo', nullif(:'inicio', ''), nullif(:'fin', ''));",
      { arbol, ...parOrdenado(id(una), id(otra)), tipo, inicio, fin },
    );
  }
  return { arbol, id };
}

async function parejasDe(arbol: string) {
  const { data } = await ana.cliente.from("parejas").select("persona_a_id, persona_b_id, tipo, inicio, fin").eq("arbol_id", arbol).order("id");
  return data!;
}

/** Lo mismo que hace un Propietario con una petición directa: la persona de la ficha va primero, sin ordenar. */
function anadir({ arbol, id }: ReturnType<typeof partida>, { ficha, elegida, tipo, inicio, fin }: CasoParejas["anadir"]) {
  return ana.cliente.from("parejas").insert({ arbol_id: arbol, persona_a_id: id(ficha), persona_b_id: id(elegida!), tipo, inicio, fin });
}

// Sin persona elegida no hay petición que hacer: es cosa de la aplicación (RF-31 y RF-46)
const CASOS_CON_ELEGIDA = CASOS_DE_PAREJAS.filter(({ anadir }) => anadir.elegida);

describe("las reglas de las parejas, en Postgres", () => {
  it.each(CASOS_CON_ELEGIDA)("$caso", async (caso) => {
    const arbol = partida(caso);
    const antes = await parejasDe(arbol.arbol);

    const { error } = await anadir(arbol, caso.anadir);

    const despues = await parejasDe(arbol.arbol);
    if (caso.resultado === "guardado") {
      const { ficha, elegida, tipo, inicio, fin } = caso.anadir;
      expect(error).toBeNull();
      expect(despues).toHaveLength(antes.length + 1);
      expect(despues).toContainEqual({ ...parOrdenado(arbol.id(ficha), arbol.id(elegida!)), tipo, inicio: inicio?.trim() || null, fin: fin?.trim() || null });
      return;
    }
    const { rechazada, nombrados = {} } = caso.resultado;
    expect(error?.message).toBeOneOf([...rechazada]);
    expect(despues).toEqual(antes);
    const nombrado = nombrados[error!.message.split(".")[0]!];
    if (nombrado) expect(error!.details).toBe(arbol.id(nombrado));
  });
});

const juanCasaConMarta = { ficha: "Juan", elegida: "Marta", tipo: "casados" };
const martaCasaConJuan = { ficha: "Marta", elegida: "Juan", tipo: "casados" };

describe("las dos personas, en cualquier orden (RF-11)", () => {
  it.each([
    ["(Juan, Marta)", juanCasaConMarta],
    ["(Marta, Juan)", martaCasaConJuan],
  ])("%s se guarda como la misma fila", async (_, pedido) => {
    const arbol = partida({});

    const { error } = await anadir(arbol, pedido);

    expect(error).toBeNull();
    const guardadas = (await parejasDe(arbol.arbol)).map(({ persona_a_id, persona_b_id }) => [persona_a_id, persona_b_id]);
    expect(guardadas).toEqual([[arbol.id("Juan"), arbol.id("Marta")].sort()]);
  });
});

describe("varias filas en una sola petición", () => {
  it("cada una ve las anteriores y no se guarda ninguna", async () => {
    const { arbol, id } = partida({});
    const fila = ({ ficha, elegida, tipo }: typeof juanCasaConMarta) => ({ arbol_id: arbol, persona_a_id: id(ficha), persona_b_id: id(elegida), tipo });

    const { error } = await ana.cliente.from("parejas").insert([fila(juanCasaConMarta), fila(martaCasaConJuan)]);

    expect(error?.message).toBe("pareja_repetida");
    expect(await parejasDe(arbol)).toEqual([]);
  });
});

describe("personas de árboles distintos", () => {
  it("se rechazan como ficha no disponible, aunque sea miembro de los dos (RF-28)", async () => {
    const robles = arbolDe(ana, "Familia Robles");
    const pedro = await cuentaCompleta();
    const mar = arbolDe(pedro, "Familia Mar");
    hacerMiembro(mar, ana, "editor");
    const juan = personaEn(robles, "Juan");
    const enMar = personaEn(mar, "Pedro");
    const motivo = async (arbol_id: string, persona_a_id: string, persona_b_id: string) =>
      (await ana.cliente.from("parejas").insert({ arbol_id, persona_a_id, persona_b_id, tipo: "pareja" })).error?.message;

    const motivos = [await motivo(robles, juan, enMar), await motivo(mar, juan, enMar), await motivo(robles, enMar, juan)];

    expect(motivos).toEqual(["ficha_no_disponible", "ficha_no_disponible", "ficha_no_disponible"]);
    expect(await parejasDe(robles)).toEqual([]);
  });
});

// P3: el trigger se ejecuta antes que RLS. Si validara a cualquiera, el motivo diría cómo es un árbol ajeno.
describe("a quien no puede escribir en el árbol, el rechazo no le revela nada", () => {
  const SIN_PERMISO = "42501";

  it.each([
    ["sin ser miembro", null],
    ["siendo Lector", "lector" as const],
  ])("%s, da igual el motivo que tendría", async (_, rol) => {
    const luis = await cuentaCompleta();
    const arbol = partida({
      fechas: { Juan: { defuncion: "1850" }, Eva: { nacimiento: "1867" } },
      filiaciones: ["Juan > Luisa"],
      parejas: [{ entre: ["Juan", "Marta"], tipo: "casados" }],
    });
    if (rol) hacerMiembro(arbol.arbol, luis, rol);
    const fila = (una: string, otra: string, tipo = "pareja", inicio?: string) => ({
      arbol_id: arbol.arbol,
      persona_a_id: arbol.id(una),
      persona_b_id: arbol.id(otra),
      tipo,
      inicio,
    });
    const filas = [
      fila("Marta", "Juan"),
      fila("Juan", "Juan"),
      fila("Juan", "Luisa"),
      fila("Juan", "Eva"),
      fila("Marta", "Eva", "amigos"),
      fila("Marta", "Eva", "pareja", "1800"),
      { ...fila("Marta", "Eva"), persona_b_id: randomUUID() },
    ];

    const codigos = [];
    for (const una of filas) codigos.push((await luis.cliente.from("parejas").insert(una)).error?.code);
    const cambio = await luis.cliente.from("parejas").update({ inicio: "1890-13" }).eq("arbol_id", arbol.arbol).select("id");

    expect(codigos).toEqual(filas.map(() => SIN_PERMISO));
    expect(cambio.error).toBeNull();
    expect(cambio.data).toEqual([]);
  });
});

describe("los cambios de una pareja, en Postgres (RF-20 y RF-31)", () => {
  it.each(CASOS_DE_CAMBIOS)("$caso", async ({ fechas, antes, cambio, resultado }) => {
    const { arbol, id } = partida({ fechas, parejas: [{ entre: ["Juan", "Marta"], ...antes }] });
    const guardada = await parejasDe(arbol);

    // Lo que envía la aplicación: el tipo y las dos fechas
    const { inicio = "", fin = "" } = cambio;
    const { error } = await ana.cliente.from("parejas").update({ tipo: cambio.tipo, inicio, fin }).eq("arbol_id", arbol);

    if ("guardada" in resultado) {
      const esperada = { inicio: null, fin: null, ...resultado.guardada };
      expect(error).toBeNull();
      expect(await parejasDe(arbol)).toEqual([{ ...guardada[0], ...esperada }]);
      return;
    }
    expect(resultado.rechazada).toContain(error?.message);
    const [campo] = error!.message.split(".") as [string];
    const nombrada = resultado.nombrados?.[campo];
    if (nombrada) expect(error!.details).toBe(id(nombrada));
    expect(await parejasDe(arbol)).toEqual(guardada);
  });
});

/** Los 12 años son `edad_minima`, sin campo. */
const motivoDeFicha = (mensaje: string) => (mensaje === "edad_minima" ? undefined : mensaje.split(".")[0]);

async function fichaDe(id: string) {
  const { data } = await ana.cliente.from("personas").select("nombre, apellidos, nacimiento, defuncion").eq("id", id).single();
  return data!;
}

describe("las reglas de las parejas al editar una ficha, en Postgres (RF-19, RF-38 y RF-45)", () => {
  it.each(CASOS_DE_FICHAS)("$caso", async ({ editar, nombre, nacimiento = "", defuncion = "", resultado, ...caso }) => {
    const { id } = partida(caso);
    const antes = await fichaDe(id(editar));

    // Lo que envía la aplicación: los cuatro datos de la ficha
    const ficha = { ...rotuloDe(editar, caso.rotulos), ...(nombre !== undefined && { nombre }), nacimiento, defuncion };
    const { error } = await ana.cliente.from("personas").update(ficha).eq("id", id(editar));

    if (resultado === "guardado") {
      expect(error).toBeNull();
      expect(await fichaDe(id(editar))).toEqual({ ...ficha, nacimiento: nacimiento || null, defuncion: defuncion || null });
      return;
    }
    expect(error?.message).toBeOneOf([...resultado.rechazada]);
    expect(await fichaDe(id(editar))).toEqual(antes);
    const campo = motivoDeFicha(error!.message);
    const nombrada = campo && resultado.nombrados?.[campo];
    if (nombrada) expect(error!.details).toBe(id(nombrada));
  });
});
