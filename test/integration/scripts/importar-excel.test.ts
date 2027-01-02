// La carga del Excel contra Supabase LOCAL (spec 005, T6). Todos los datos son inventados.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ejecutar } from "../../../scripts/importar-excel/principal.ts";
import { casados, dejarAprobada, FAMILIA, persona } from "../../utils/aprobacion-ficticia.ts";
import { arbolDe, cuentaCompleta, type Cuenta } from "../soporte/arboles";
import { ejecutarSql } from "../soporte/sql";

let carpeta: string;
let salida: string[];
let ana: Cuenta;
let correo: string;
let arbol: string;

/** Lo que PostgreSQL ha escrito en su registro desde ese momento. */
const registroDelServidor = (desde: string) =>
  // eslint-disable-next-line sonarjs/no-os-command-from-path -- PATH del usuario, igual que gh o vercel
  spawnSync("docker", ["logs", "--since", desde, "supabase_db_arbol-genealogico"], { encoding: "utf8" }).stderr;

const emailDe = async ({ cliente }: Cuenta) => (await cliente.auth.getUser()).data.user!.email!;

beforeEach(async () => {
  carpeta = mkdtempSync(path.join(tmpdir(), "carga-"));
  salida = [];
  ana = await cuentaCompleta();
  correo = await emailDe(ana);
  arbol = arbolDe(ana, "LosMartinez");
});
afterEach(() => rmSync(carpeta, { recursive: true, force: true }));

const lanzar = (...argumentos: string[]) =>
  ejecutar([...argumentos.slice(0, 1), carpeta, ...argumentos.slice(1)], {
    repositorio: process.cwd(),
    escribir: (linea) => salida.push(linea),
    interactivo: false,
    preguntar: () => correo,
    preguntarSecreto: () => "",
  });

const cuantos = (tabla: "personas" | "filiaciones" | "parejas", del = arbol) =>
  Number(ejecutarSql(`select count(*) from public.${tabla} where arbol_id = :'arbol';`, { arbol: del })[0]);
const guardado = () => [cuantos("personas"), cuantos("filiaciones"), cuantos("parejas")];

// Un apellido que no está en ningún otro sitio, para buscarlo donde no debe quedar
const MARCA = "Xilofonez";

describe("cargar y comparar en local", () => {
  it("no deja los datos en las estadísticas de la base de datos (RF-28)", () => {
    ejecutarSql("select extensions.pg_stat_statements_reset();");
    dejarAprobada(carpeta, { personas: [persona("F2", "Juan", { apellidos: MARCA })], progenitores: [], parejas: [] });
    expect(lanzar("cargar")).toBe(0);
    const conRastro = "select query from extensions.pg_stat_statements where query like '%' || :'marca' || '%';";
    expect(ejecutarSql(conRastro, { marca: MARCA })).toEqual([]);
  });

  it("si una restricción rechaza una fila, sus datos no van al registro del servidor (RF-28)", () => {
    // Pasa de 100 caracteres: PostgreSQL pondría la fila entera en el detalle del error
    const apellidos = `${MARCA}${"z".repeat(100)}`;
    dejarAprobada(carpeta, { personas: [persona("F2", "Juan", { apellidos })], progenitores: [], parejas: [] });
    const desde = new Date().toISOString();
    expect(lanzar("cargar")).toBe(1);
    expect(registroDelServidor(desde)).toContain("carga|");
    expect(registroDelServidor(desde)).not.toContain(MARCA);
  });

  it("guarda lo aprobado, con sus ids, y la comparación coincide (RF-19 y RF-24)", () => {
    const aprobada = dejarAprobada(carpeta);
    expect(lanzar("cargar")).toBe(0);
    expect(guardado()).toEqual([3, 2, 1]);
    expect(ejecutarSql("select id from public.personas where arbol_id = :'arbol' order by creada_en;", { arbol })).toEqual(
      aprobada.personas.map((p) => p.id),
    );
    expect(salida).toEqual([
      "Carga terminada.",
      "En el árbol hay 3 fichas, 2 progenitores y 1 parejas.",
      "Todo coincide con lo aprobado.",
    ]);
  });

  it("quienes se llaman igual quedan por el orden del listado, y los de texto después (RF-35)", () => {
    const aprobada = dejarAprobada(carpeta, {
      personas: [persona("C:D40", "Juan", {}, "D4"), persona("F9", "Juan", {}, "C90"), persona("F2", "Juan", {}, "C200")],
      progenitores: [],
      parejas: [],
    });
    expect(aprobada.personas.map((p) => p.ref)).toEqual(["F2", "F9", "C:D40"]);
    expect(lanzar("cargar")).toBe(0);
    expect(
      ejecutarSql("select id from public.personas where arbol_id = :'arbol' order by creada_en;", { arbol }),
    ).toEqual(aprobada.personas.map((p) => p.id));
    expect(ejecutarSql("select count(distinct creada_en) from public.personas where arbol_id = :'arbol';", { arbol })).toEqual([
      "3",
    ]);
  });

  /** Mientras dura `hacer`, un trigger de prueba cambia lo que se guarda en este árbol. */
  function conTrigger(tabla: "personas" | "parejas", cuerpo: string, hacer: () => void) {
    const nombre = `prueba_${arbol.replaceAll("-", "")}`;
    ejecutarSql(
      `create function public.${nombre}() returns trigger language plpgsql as 'begin ${cuerpo} end';
       create trigger ${nombre} before insert on public.${tabla} for each row when (new.arbol_id = :'arbol')
       execute function public.${nombre}();`,
      { arbol },
    );
    try {
      hacer();
    } finally {
      ejecutarSql(`drop function public.${nombre}() cascade;`);
    }
  }

  it("si lo guardado no cuadra en número con lo aprobado, se cancela todo (plan 2.4)", () => {
    dejarAprobada(carpeta);
    conTrigger("parejas", "return null;", () => expect(lanzar("cargar")).toBe(1));
    expect(salida).toEqual(["Lo guardado no cuadra con lo aprobado. No se ha cargado nada."]);
    expect(guardado()).toEqual([0, 0, 0]);
  });

  it("si tras cargar algo no coincide, lo dice y termina con error (RF-24)", () => {
    dejarAprobada(carpeta);
    conTrigger("personas", "new.defuncion := ''2000''; return new;", () => expect(lanzar("cargar")).toBe(1));
    expect(salida).toContain("Hay 3 diferencias con lo aprobado:");
  });

  it("si rechaza el último vínculo, no queda nada y solo dice el código y las referencias (RF-19 y RF-28)", () => {
    const personas = [...FAMILIA.personas, persona("F5", "Luis", { apellidos: "Soler", nacimiento: "1800", defuncion: "1820" })];
    dejarAprobada(carpeta, { ...FAMILIA, personas, parejas: [...FAMILIA.parejas, casados("F4", "F5")] });
    expect(lanzar("cargar")).toBe(1);
    expect(guardado()).toEqual([0, 0, 0]);
    expect(salida).toEqual([
      "La base de datos ha rechazado la carga: no_coincidieron en F4, F5. El árbol queda como estaba.",
      "El detalle está en error-de-carga.txt, en la carpeta privada.",
    ]);
    expect(readFileSync(path.join(carpeta, "error-de-carga.txt"), "utf8")).toContain("no_coincidieron");
    expect(statSync(path.join(carpeta, "error-de-carga.txt")).mode & 0o777).toBe(0o600);
  });

  it("solo carga en el «LosMartinez» de la cuenta indicada (RF-20)", async () => {
    dejarAprobada(carpeta);
    const otra = await cuentaCompleta();
    const suyo = arbolDe(otra, "Familia Robles");
    correo = await emailDe(otra);
    expect(lanzar("cargar")).toBe(1);
    expect(salida).toEqual(["La cuenta indicada no tiene un árbol «LosMartinez». No se ha cargado nada."]);
    expect([cuantos("personas"), cuantos("personas", suyo)]).toEqual([0, 0]);
  });

  it("sin árbol con ese nombre, o con dos, no carga (RF-20)", () => {
    dejarAprobada(carpeta);
    ejecutarSql("update public.arboles set nombre = 'Martinez' where id = :'arbol';", { arbol });
    expect(lanzar("cargar")).toBe(1);
    ejecutarSql("update public.arboles set nombre = 'LosMartinez' where id = :'arbol';", { arbol });
    arbolDe(ana, "LosMartinez");
    expect(lanzar("cargar")).toBe(1);
    expect(salida).toEqual([
      "La cuenta indicada no tiene un árbol «LosMartinez». No se ha cargado nada.",
      "La cuenta indicada tiene más de un árbol «LosMartinez». No se ha cargado nada.",
    ]);
    expect(cuantos("personas")).toBe(0);
  });

  it("en un árbol con alguien no carga, así que repetir no duplica (RF-21)", () => {
    dejarAprobada(carpeta);
    lanzar("cargar");
    salida = [];
    expect(lanzar("cargar")).toBe(1);
    expect(salida).toEqual(["El árbol ya tiene personas. No se ha cargado nada."]);
    expect(guardado()).toEqual([3, 2, 1]);
  });

  it("carga 500 fichas, el límite de un árbol (RF-22)", () => {
    const personas = Array.from({ length: 500 }, (_, i) => persona(`F${i + 2}`, "Juan"));
    dejarAprobada(carpeta, { personas, progenitores: [], parejas: [] });
    expect(lanzar("cargar")).toBe(0);
    expect(cuantos("personas")).toBe(500);
    expect(salida.at(-1)).toBe("Todo coincide con lo aprobado.");
  }, 30_000);

  it("comparar señala un dato cambiado después en la aplicación, sin cargar nada (RF-24)", async () => {
    const aprobada = dejarAprobada(carpeta);
    lanzar("cargar");
    const { error } = await ana.cliente.from("personas").update({ nacimiento: "1871" }).eq("id", aprobada.personas[1]!.id);
    expect(error).toBeNull();
    salida = [];
    expect(lanzar("comparar")).toBe(1);
    expect(salida).toEqual([
      "En el árbol hay 3 fichas, 2 progenitores y 1 parejas.",
      "Hay 1 diferencias con lo aprobado:",
      "F3: la ficha es distinta",
    ]);
    expect(guardado()).toEqual([3, 2, 1]);
  });

  it("lo cargado lo lee y lo edita su Propietaria, y otra cuenta no ve nada (RF-26)", async () => {
    const aprobada = dejarAprobada(carpeta);
    lanzar("cargar");
    const luis = await cuentaCompleta();
    const leidas = async ({ cliente }: Cuenta) => (await cliente.from("personas").select("id").eq("arbol_id", arbol)).data;
    expect(await leidas(ana)).toHaveLength(3);
    expect(await leidas(luis)).toEqual([]);
    const cambio = await ana.cliente.from("personas").update({ nacimiento: "1868" }).eq("id", aprobada.personas[0]!.id).select("nacimiento");
    expect(cambio.data).toEqual([{ nacimiento: "1868" }]);
  });

  it("antes de cargar, comparar dice que el árbol está vacío y no escribe (R6)", () => {
    dejarAprobada(carpeta);
    expect(lanzar("comparar")).toBe(0);
    expect(salida).toEqual(["El árbol existe y está vacío."]);
    expect(guardado()).toEqual([0, 0, 0]);
  });
});
