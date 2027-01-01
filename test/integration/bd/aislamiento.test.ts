// Quién puede leer y escribir cada árbol (plan 002: 2 «Tablas», P15 a P17).
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { arbolDe, cuentaNueva, hacerMiembro, parejaDe, parOrdenado, personaEn, progenitorDe, type Cuenta } from "../soporte/arboles";
import { clienteNuevo } from "../soporte/cuentas";
import { ejecutarSql } from "../soporte/sql";

const SIN_PERMISO = "42501";

// «Familia Robles»: Ana (Propietaria), Elena (Editora) y Luis (Lector). «Familia Mar»: Pedro (Propietario).
let ana: Cuenta, elena: Cuenta, luis: Cuenta, pedro: Cuenta;
let robles: string, mar: string;
let juan: string, marta: string, eva: string;
let juanYEva: string;

beforeAll(async () => {
  [ana, elena, luis, pedro] = await Promise.all([cuentaNueva(), cuentaNueva(), cuentaNueva(), cuentaNueva()]);
  robles = arbolDe(ana, "Familia Robles");
  mar = arbolDe(pedro, "Familia Mar");
  hacerMiembro(robles, elena, "editor");
  hacerMiembro(robles, luis, "lector");
  juan = personaEn(robles, "Juan");
  marta = personaEn(robles, "Marta");
  progenitorDe(robles, marta, juan);
  eva = personaEn(robles, "Eva");
  juanYEva = parejaDe(robles, juan, eva);
});

describe("leer un árbol", () => {
  // Es la consulta de la versión publicada: una tabla nueva que uniera arboles y personas la volvería ambigua (plan 004).
  it("la Propietaria lo lee entero en una sola consulta", async () => {
    const { data, error } = await ana.cliente
      .from("arboles")
      .select("nombre, miembros(rol), personas(nombre), filiaciones(hijo_id, progenitor_id)")
      .eq("id", robles)
      .single();

    expect(error).toBeNull();
    expect(data).toEqual({
      nombre: "Familia Robles",
      miembros: [{ rol: "propietario" }],
      personas: expect.arrayContaining([{ nombre: "Juan" }, { nombre: "Marta" }]),
      filiaciones: [{ hijo_id: marta, progenitor_id: juan }],
    });
  });
});

describe("leer las parejas", () => {
  it.each([
    ["la Propietaria", () => ana],
    ["la Editora", () => elena],
    ["el Lector", () => luis],
  ])("%s lee la pareja", async (_, cuenta) => {
    const { data, error } = await cuenta()
      .cliente.from("parejas")
      .select("id, persona_a_id, persona_b_id, tipo, inicio, fin")
      .eq("arbol_id", robles);

    expect(error).toBeNull();
    expect(data).toEqual([{ id: juanYEva, ...parOrdenado(juan, eva), tipo: "casados", inicio: null, fin: null }]);
  });
});

const TABLAS = [
  ["arboles", "id"],
  ["miembros", "arbol_id"],
  ["personas", "arbol_id"],
  ["filiaciones", "arbol_id"],
  ["parejas", "arbol_id"],
] as const;

describe("quien no es miembro", () => {
  it.each(TABLAS)("obtiene 0 filas de %s", async (tabla, columna) => {
    const { data, error } = await pedro.cliente.from(tabla).select(columna).eq(columna, robles);

    expect(error).toBeNull();
    expect(data).toEqual([]);
  });
});

describe("sin sesión", () => {
  it.each(TABLAS)("no se consulta %s", async (tabla, columna) => {
    const { data, error } = await clienteNuevo().from(tabla).select(columna);

    expect(error?.code).toBe(SIN_PERMISO);
    expect(data).toBeNull();
  });
});

async function nombreDe(tabla: "arboles" | "personas", id: string): Promise<string> {
  const { data } = await ana.cliente.from(tabla).select("nombre").eq("id", id).single();
  return data!.nombre as string;
}

async function progenitoresDe(hijoId: string): Promise<string[]> {
  const { data } = await ana.cliente.from("filiaciones").select("progenitor_id").eq("hijo_id", hijoId);
  return data!.map((fila) => fila.progenitor_id as string);
}

describe("qué puede escribir cada rol", () => {
  it.each([
    ["la Propietaria", () => ana],
    ["la Editora", () => elena],
  ])("%s crea y edita fichas, y añade y quita progenitores", async (_, cuenta) => {
    const { cliente } = cuenta();
    const id = randomUUID();

    expect((await cliente.from("personas").insert({ id, arbol_id: robles, nombre: "Nuria" })).error).toBeNull();
    const datos = { nombre: "Nuria Luz", apellidos: "Robles", nacimiento: "1867", defuncion: "1930" };
    expect((await cliente.from("personas").update(datos).eq("id", id)).error).toBeNull();
    expect((await ana.cliente.from("personas").select("nombre, apellidos, nacimiento, defuncion").eq("id", id).single()).data).toEqual(datos);

    const vinculo = { arbol_id: robles, hijo_id: id, progenitor_id: juan };
    expect((await cliente.from("filiaciones").insert(vinculo)).error).toBeNull();
    expect(await progenitoresDe(id)).toEqual([juan]);

    expect((await cliente.from("filiaciones").delete().match(vinculo)).error).toBeNull();
    expect(await progenitoresDe(id)).toEqual([]);
  });

  // La lista se ordena por creada_en: la pone siempre la base de datos.
  it.each([
    ["la Propietaria", () => ana],
    ["la Editora", () => elena],
  ])("%s no fija cuándo se creó una ficha ni un vínculo", async (_, cuenta) => {
    const { cliente } = cuenta();
    const creada_en = "2000-01-01T00:00:00Z";

    const persona = await cliente.from("personas").insert({ arbol_id: robles, nombre: "Antigua", creada_en });
    const vinculo = await cliente.from("filiaciones").insert({ arbol_id: robles, hijo_id: juan, progenitor_id: marta, creada_en });

    expect(persona.error?.code).toBe(SIN_PERMISO);
    expect(vinculo.error?.code).toBe(SIN_PERMISO);
    expect(await progenitoresDe(juan)).toEqual([]);
  });

  it.each([
    ["el Lector", () => luis],
    ["quien no es miembro", () => pedro],
  ])("%s no crea ni cambia nada", async (_, cuenta) => {
    const { cliente } = cuenta();

    const persona = await cliente.from("personas").insert({ arbol_id: robles, nombre: "Intruso" });
    const vinculo = await cliente.from("filiaciones").insert({ arbol_id: robles, hijo_id: juan, progenitor_id: marta });
    await cliente.from("personas").update({ nombre: "Otro" }).eq("id", juan);
    await cliente.from("filiaciones").delete().eq("hijo_id", marta);
    await cliente.from("arboles").update({ nombre: "Otro" }).eq("id", robles);

    expect(persona.error?.code).toBe(SIN_PERMISO);
    expect(vinculo.error?.code).toBe(SIN_PERMISO);
    expect(await nombreDe("personas", juan)).toBe("Juan");
    expect(await nombreDe("arboles", robles)).toBe("Familia Robles");
    expect(await progenitoresDe(marta)).toEqual([juan]);
    expect(await progenitoresDe(juan)).toEqual([]);
  });

  it("el nombre del árbol lo cambia su Propietario y nadie más", async () => {
    await elena.cliente.from("arboles").update({ nombre: "De Elena" }).eq("id", robles);
    expect(await nombreDe("arboles", robles)).toBe("Familia Robles");

    expect((await pedro.cliente.from("arboles").update({ nombre: "Familia del Mar" }).eq("id", mar)).error).toBeNull();
    const { data } = await pedro.cliente.from("arboles").select("nombre").eq("id", mar).single();
    expect(data).toEqual({ nombre: "Familia del Mar" });
  });
});

async function parejasDeRobles(): Promise<unknown[]> {
  const columnas = "id, persona_a_id, persona_b_id, tipo, inicio, fin";
  const { data } = await ana.cliente.from("parejas").select(columnas).eq("arbol_id", robles).order("creada_en");
  return data!;
}

describe("qué puede hacer cada rol con las parejas", () => {
  it.each([
    ["la Propietaria", () => ana],
    ["la Editora", () => elena],
  ])("%s añade, cambia y quita", async (_, cuenta) => {
    const { cliente } = cuenta();
    const par = parOrdenado(personaEn(robles, "Nuria"), personaEn(robles, "Iker"));
    const antes = await parejasDeRobles();

    const alta = await cliente.from("parejas").insert({ arbol_id: robles, ...par, tipo: "pareja", inicio: "1890", fin: "1895" }).select("id").single();
    expect(alta.error).toBeNull();
    const id = alta.data!.id as string;

    const cambio = { tipo: "separados", inicio: "1891", fin: null };
    expect((await cliente.from("parejas").update(cambio).eq("id", id)).error).toBeNull();
    expect(await parejasDeRobles()).toEqual([...antes, { id, ...par, ...cambio }]);

    expect((await cliente.from("parejas").delete().eq("id", id)).error).toBeNull();
    expect(await parejasDeRobles()).toEqual(antes);
  });

  it.each([
    ["el Lector", () => luis.cliente],
    ["quien no es miembro", () => pedro.cliente],
    ["quien no tiene sesión", () => clienteNuevo()],
  ])("%s no cambia nada", async (_, cliente) => {
    const par = parOrdenado(personaEn(robles, "Nuria"), personaEn(robles, "Iker"));
    const antes = await parejasDeRobles();

    const alta = await cliente().from("parejas").insert({ arbol_id: robles, ...par, tipo: "pareja" });
    await cliente().from("parejas").update({ tipo: "separados" }).eq("id", juanYEva);
    await cliente().from("parejas").delete().eq("id", juanYEva);

    expect(alta.error?.code).toBe(SIN_PERMISO);
    expect(await parejasDeRobles()).toEqual(antes);
  });
});

describe("nadie fija lo que pone la base de datos ni cambia a quién une una pareja", () => {
  // Miembro de los dos árboles: ni así puede mover una pareja (RF-29).
  let doble: Cuenta;

  beforeAll(async () => {
    doble = await cuentaNueva();
    hacerMiembro(robles, doble, "editor");
    hacerMiembro(mar, doble, "editor");
  });

  it.each([
    ["la Propietaria", () => ana],
    ["la Editora", () => elena],
  ])("%s no elige el id ni creada_en", async (_, cuenta) => {
    const nueva = { arbol_id: robles, ...parOrdenado(personaEn(robles, "Nuria"), personaEn(robles, "Iker")), tipo: "pareja" };
    const antes = await parejasDeRobles();

    const conId = await cuenta().cliente.from("parejas").insert({ ...nueva, id: randomUUID() });
    const conFecha = await cuenta().cliente.from("parejas").insert({ ...nueva, creada_en: "2000-01-01T00:00:00Z" });

    expect(conId.error?.code).toBe(SIN_PERMISO);
    expect(conFecha.error?.code).toBe(SIN_PERMISO);
    expect(await parejasDeRobles()).toEqual(antes);
  });

  it.each([
    ["id", () => randomUUID()],
    ["creada_en", () => "2000-01-01T00:00:00Z"],
    ["arbol_id", () => mar],
    ["persona_a_id", () => marta],
    ["persona_b_id", () => marta],
  ])("no se cambia %s", async (columna, valor) => {
    const antes = await parejasDeRobles();

    const { error } = await doble.cliente.from("parejas").update({ [columna]: valor() }).eq("id", juanYEva);

    expect(error?.code).toBe(SIN_PERMISO);
    expect(await parejasDeRobles()).toEqual(antes);
  });
});

// Ordenar las dos personas y explicar cada rechazo lo hace el trigger validar_pareja: aquí basta con que no se guarde.
describe("la tabla no admite parejas mal formadas", () => {
  it.each([
    ["repetida", () => ({ ...parOrdenado(juan, eva), tipo: "pareja" })],
    ["de un tipo desconocido", () => ({ ...parOrdenado(juan, marta), tipo: "amigos" })],
  ])("%s", async (_, fila) => {
    const antes = await parejasDeRobles();

    const { error } = await ana.cliente.from("parejas").insert({ arbol_id: robles, ...fila() });

    expect(error).not.toBeNull();
    expect(await parejasDeRobles()).toEqual(antes);
  });

  it("nunca guarda la persona de id mayor primero", async () => {
    const { persona_a_id, persona_b_id } = parOrdenado(personaEn(robles, "Nuria"), personaEn(robles, "Iker"));

    await ana.cliente.from("parejas").insert({ arbol_id: robles, persona_a_id: persona_b_id, persona_b_id: persona_a_id, tipo: "pareja" });

    const { data } = await ana.cliente.from("parejas").select("persona_a_id, persona_b_id").eq("arbol_id", robles);
    expect(data!.filter((pareja) => pareja.persona_a_id >= pareja.persona_b_id)).toEqual([]);
  });
});

describe("no se unen personas de árboles distintos", () => {
  // El caso de Luis en la spec: miembro de los dos árboles.
  let doble: Cuenta;
  let pedroEnMar: string;

  beforeAll(async () => {
    doble = await cuentaNueva();
    hacerMiembro(robles, doble, "editor");
    hacerMiembro(mar, doble, "editor");
    pedroEnMar = personaEn(mar, "Pedro");
  });

  it.each([
    ["el árbol de una", () => robles],
    ["el árbol de la otra", () => mar],
  ])("con %s", async (_, arbol) => {
    const { error } = await doble.cliente.from("parejas").insert({ arbol_id: arbol(), ...parOrdenado(juan, pedroEnMar), tipo: "pareja" });

    expect(error).not.toBeNull();
    expect(error?.code).not.toBe(SIN_PERMISO);
    expect((await doble.cliente.from("parejas").select("id").or(`persona_a_id.eq.${pedroEnMar},persona_b_id.eq.${pedroEnMar}`)).data).toEqual([]);
  });
});

async function rolEn(cuenta: Cuenta, arbolId: string): Promise<string[]> {
  const { data } = await cuenta.cliente.from("miembros").select("rol").eq("arbol_id", arbolId);
  return data!.map((fila) => fila.rol as string);
}

describe("nadie se hace miembro ni cambia de rol", () => {
  it.each(["editor", "propietario"])("quien no es miembro no se añade como %s", async (rol) => {
    const { error } = await pedro.cliente.from("miembros").insert({ arbol_id: robles, usuario_id: pedro.id, rol });

    expect(error?.code).toBe(SIN_PERMISO);
    expect(await rolEn(pedro, robles)).toEqual([]);
  });

  it.each([
    ["el Lector", () => luis, "lector"],
    ["la Editora", () => elena, "editor"],
  ])("%s no cambia su rol", async (_, cuenta, rol) => {
    const { error } = await cuenta().cliente.from("miembros").update({ rol: "propietario" }).eq("arbol_id", robles);

    expect(error?.code).toBe(SIN_PERMISO);
    expect(await rolEn(cuenta(), robles)).toEqual([rol]);
  });

  it("ni la Propietaria añade a otra cuenta", async () => {
    const { error } = await ana.cliente.from("miembros").insert({ arbol_id: robles, usuario_id: pedro.id, rol: "lector" });

    expect(error?.code).toBe(SIN_PERMISO);
    expect(await rolEn(pedro, robles)).toEqual([]);
  });

  it("ni se crea un árbol directamente, ni se pone a otra cuenta como Propietario", async () => {
    const alta = await ana.cliente.from("arboles").insert({ nombre: "Otro", propietario_id: ana.id });
    const cambio = await ana.cliente.from("arboles").update({ propietario_id: pedro.id }).eq("id", robles);

    expect(alta.error?.code).toBe(SIN_PERMISO);
    expect(cambio.error?.code).toBe(SIN_PERMISO);
  });
});

describe("nadie borra ni mueve", () => {
  it.each(["arboles", "personas", "miembros"] as const)("la Propietaria no borra %s", async (tabla) => {
    const columna = tabla === "miembros" ? "arbol_id" : "id";
    const valor = tabla === "personas" ? juan : robles;

    const { error } = await ana.cliente.from(tabla).delete().eq(columna, valor);

    expect(error?.code).toBe(SIN_PERMISO);
    expect((await ana.cliente.from(tabla).select(columna).eq(columna, valor)).data).toHaveLength(1);
  });

  // El caso de Luis en la spec: miembro de los dos árboles.
  describe("con quien es miembro de los dos árboles", () => {
    let doble: Cuenta;
    let pedroEnMar: string;

    beforeAll(async () => {
      doble = await cuentaNueva();
      hacerMiembro(robles, doble, "editor");
      hacerMiembro(mar, doble, "editor");
      pedroEnMar = personaEn(mar, "Pedro");
    });

    it("no mueve una persona ni un vínculo al otro árbol", async () => {
      const persona = await doble.cliente.from("personas").update({ arbol_id: mar }).eq("id", juan);
      const vinculo = await doble.cliente.from("filiaciones").update({ arbol_id: mar }).eq("hijo_id", marta);

      expect(persona.error?.code).toBe(SIN_PERMISO);
      expect(vinculo.error?.code).toBe(SIN_PERMISO);
      expect(await nombreDe("personas", juan)).toBe("Juan");
      expect(await progenitoresDe(marta)).toEqual([juan]);
    });

    it.each([
      ["el hijo", () => robles],
      ["el progenitor", () => mar],
    ])("no une personas de árboles distintos, con el árbol de %s", async (_, arbol) => {
      const { error } = await doble.cliente.from("filiaciones").insert({ arbol_id: arbol(), hijo_id: juan, progenitor_id: pedroEnMar });

      expect(error?.message).toBe("ficha_no_disponible");
      expect(await progenitoresDe(juan)).toEqual([]);
    });
  });
});

describe("cada uno ve solo su pertenencia", () => {
  it.each([
    ["la Propietaria", () => ana, "propietario"],
    ["la Editora", () => elena, "editor"],
    ["el Lector", () => luis, "lector"],
  ])("%s ve una fila, la suya", async (_, cuenta, rol) => {
    const { data, error } = await cuenta().cliente.from("miembros").select("usuario_id, rol").eq("arbol_id", robles);

    expect(error).toBeNull();
    expect(data).toEqual([{ usuario_id: cuenta().id, rol }]);
  });

  it.each([
    ["la Propietaria", () => ana],
    ["la Editora", () => elena],
    ["el Lector", () => luis],
  ])("%s no puede leer quién es el Propietario", async (_, cuenta) => {
    const arboles = () => cuenta().cliente.from("arboles");

    expect((await arboles().select("propietario_id")).error?.code).toBe(SIN_PERMISO);
    expect((await arboles().select("*")).error?.code).toBe(SIN_PERMISO);
    expect((await arboles().select("id").eq("propietario_id", ana.id)).error?.code).toBe(SIN_PERMISO);
  });
});

async function borrarCuenta(cuenta: Cuenta) {
  // Lo mismo que hace el responsable desde el panel de Supabase.
  return clienteNuevo("secreta").auth.admin.deleteUser(cuenta.id);
}

function filasDe(tabla: (typeof TABLAS)[number][0], columna: string, arbolId: string): number {
  const sql = `select count(*) from public.${tabla} where ${columna} = :'arbol';`;
  return Number(ejecutarSql(sql, { arbol: arbolId })[0]);
}

// Va la última: borra cuentas de las que dependen los casos anteriores.
describe("borrar una cuenta", () => {
  it("borra su árbol con todo, quita sus accesos y respeta los árboles ajenos", async () => {
    hacerMiembro(mar, ana, "lector");
    parejaDe(mar, personaEn(mar, "Pedro"), personaEn(mar, "Rosa"));
    const deMar = TABLAS.map(([tabla, columna]) => filasDe(tabla, columna, mar));

    expect((await borrarCuenta(ana)).error).toBeNull();

    for (const [tabla, columna] of TABLAS) expect(filasDe(tabla, columna, robles)).toBe(0);
    // Solo desaparece el acceso de Ana a «Familia Mar».
    expect(TABLAS.map(([tabla, columna]) => filasDe(tabla, columna, mar))).toEqual(deMar.with(1, deMar[1]! - 1));
    expect((await luis.cliente.from("arboles").select("id")).data).toEqual([]);
  });
});
