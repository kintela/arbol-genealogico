// Los dos adaptadores de Supabase de `arbol`, contra la base de datos local (plan 002: P19, P20 y 3c).
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { listarPersonas } from "@/features/arbol/application/listar-personas";
import type { ArbolRepository } from "@/features/arbol/application/ports/arbol-repository";
import { leerArbolId, type ArbolId } from "@/features/arbol/domain/arbol-id";
import { validarNombreArbol, type NombreArbol } from "@/features/arbol/domain/nombre-arbol";
import type { Pareja } from "@/features/arbol/domain/pareja";
import type { Persona } from "@/features/arbol/domain/persona";
import { leerPersonaId } from "@/features/arbol/domain/persona-id";
import { createSupabaseArbolRepository } from "@/features/arbol/infrastructure/supabase-arbol-repository";
import { createSupabaseMisArbolesRepository } from "@/features/arbol/infrastructure/supabase-mis-arboles-repository";
import { cuentaCompleta, cuentaNueva, hacerMiembro, parejaDe, parOrdenado, type Cuenta } from "../soporte/arboles";
import { clienteNuevo } from "../soporte/cuentas";
import { ejecutarSql } from "../soporte/sql";

function nombre(texto: string): NombreArbol {
  const validacion = validarNombreArbol(texto);
  if (!validacion.ok) throw new Error(validacion.error);
  return validacion.nombre;
}

function persona(nombreDePila: string): Persona {
  return { id: leerPersonaId(randomUUID())!, nombre: nombreDePila, apellidos: "", nacimiento: null, defuncion: null };
}

/** Una cuenta completa con su árbol, creado por el adaptador, y el repositorio con su sesión. */
async function conArbol(nombreDelArbol = "Familia Robles") {
  const cuenta: Cuenta = await cuentaCompleta();
  const mios = createSupabaseMisArbolesRepository(cuenta.cliente);
  const creado = await mios.crear(nombre(nombreDelArbol));
  if (!("id" in creado)) throw new Error(creado.motivo);
  return { cuenta, mios, arbolId: creado.id, repo: createSupabaseArbolRepository(cuenta.cliente) };
}

describe("guardar y leer", () => {
  it("un árbol creado, con una ficha y un vínculo, se lee como se guardó", async () => {
    const { mios, repo, arbolId } = await conArbol();
    const juan: Persona = { ...persona("Juan"), apellidos: "Robles", nacimiento: "1950-03" as Persona["nacimiento"], defuncion: "2001" as Persona["defuncion"] };
    const marta = persona("Marta");
    const vinculo = { hijoId: marta.id, progenitorId: juan.id };

    expect(await repo.guardar(arbolId, { tipo: "crear_persona", dato: juan })).toBeNull();
    expect(await repo.guardar(arbolId, { tipo: "crear_persona", dato: marta })).toBeNull();
    expect(await repo.guardar(arbolId, { tipo: "anadir_filiacion", dato: vinculo })).toBeNull();

    expect(await repo.abrir(arbolId)).toEqual({
      nombre: "Familia Robles",
      rol: "propietario",
      arbol: { personas: [juan, marta], filiaciones: [vinculo] },
    });
    expect(await mios.listar()).toEqual({
      limite: 1,
      arboles: [{ id: arbolId, nombre: "Familia Robles", rol: "propietario", creadoEn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/) }],
    });
  });
});

async function abrir(repo: ArbolRepository, arbolId: ArbolId) {
  const apertura = await repo.abrir(arbolId);
  if (typeof apertura === "string") throw new Error(apertura);
  return apertura;
}

async function abrirConParejas(repo: ArbolRepository, arbolId: ArbolId) {
  const apertura = await repo.abrirConParejas(arbolId);
  if (typeof apertura === "string") throw new Error(apertura);
  return apertura;
}

/** Sin las reglas de la base de datos: así se ve lo que no se podría haber guardado. */
function parejaSinComprobar(arbolId: string, una: string, otra: string, inicio: string): void {
  const { persona_a_id, persona_b_id } = parOrdenado(una, otra);
  ejecutarSql(
    `set session_replication_role = replica;
     insert into public.parejas (arbol_id, persona_a_id, persona_b_id, tipo, inicio)
     values (:'arbol', :'a', :'b', 'casados', nullif(:'inicio', ''));`,
    { arbol: arbolId, a: persona_a_id, b: persona_b_id, inicio },
  );
}

describe("leer el árbol con sus parejas", () => {
  it("llegan con el árbol, con el tipo y las fechas guardadas", async () => {
    const { repo, arbolId, juan, ana } = await conFamilia();
    const id = parejaDe(arbolId, juan.id, ana.id, "separados");
    ejecutarSql("update public.parejas set inicio = '1970-05', fin = '1990' where id = :'id';", { id });
    const [personaAId, personaBId] = [juan.id, ana.id].sort();

    const apertura = await abrirConParejas(repo, arbolId);

    expect(apertura).toMatchObject({ nombre: "Familia Robles", rol: "propietario" });
    expect(apertura.arbol.personas).toHaveLength(4);
    expect(apertura.arbol.filiaciones).toHaveLength(1);
    expect(apertura.arbol.parejas).toEqual([
      { id, personaAId, personaBId, tipo: "separados", inicio: "1970-05", fin: "1990" },
    ]);
  });

  it("el árbol ajeno y la falta de sesión se responden como en `abrir`", async () => {
    const { arbolId: ajeno } = await conArbol("Familia Mar");
    const { repo } = await conArbol();

    expect(await repo.abrirConParejas(ajeno)).toBe("arbol_no_disponible");
    expect(await createSupabaseArbolRepository(clienteNuevo()).abrirConParejas(ajeno)).toBe("sin_sesion");
  });

  it.each([
    ["una fecha que no lo es", "ayer", false, "parejas.inicio"],
    ["una persona que no está en el árbol", "", true, "parejas.persona"],
  ])("%s es un fallo nuestro", async (_caso, inicio, conDesconocida, columna) => {
    const { repo, arbolId, juan, ana } = await conFamilia();
    parejaSinComprobar(arbolId, juan.id, conDesconocida ? randomUUID() : ana.id, inicio);

    await expect(repo.abrirConParejas(arbolId)).rejects.toMatchObject({
      name: "BusinessError",
      code: "arbol.datos_corruptos",
      message: expect.stringContaining(columna),
    });
  });
});

describe("el orden", () => {
  it("fichas y vínculos salen por orden de creación, no como estén guardadas las filas", async () => {
    const { repo, arbolId } = await conArbol();
    const [hija, padre, madre] = ["Marta", "Juan", "Ana"].map((n) => persona(n)) as [Persona, Persona, Persona];
    for (const dato of [hija, padre, madre]) await repo.guardar(arbolId, { tipo: "crear_persona", dato });
    for (const { id } of [padre, madre]) {
      await repo.guardar(arbolId, { tipo: "anadir_filiacion", dato: { hijoId: hija.id, progenitorId: id } });
    }
    // Lo primero que se guardó pasa a ser lo último creado
    ejecutarSql("update public.personas set creada_en = now() where id = :'id';", { id: hija.id });
    ejecutarSql("update public.filiaciones set creada_en = now() where progenitor_id = :'id';", { id: padre.id });

    const { arbol } = await abrir(repo, arbolId);

    expect(arbol.personas.map(({ id }) => id)).toEqual([padre.id, madre.id, hija.id]);
    expect(arbol.filiaciones.map(({ progenitorId }) => progenitorId)).toEqual([madre.id, padre.id]);
  });
});

describe("un árbol que no está disponible", () => {
  it("el ajeno, el inexistente y el de id mal formado dan lo mismo", async () => {
    const { arbolId: ajeno } = await conArbol("Familia Mar");
    const { repo } = await conArbol();
    const ver = listarPersonas(repo);
    const noDisponible = { ok: false, motivo: "arbol_no_disponible" };

    expect(await ver(ajeno)).toEqual(noDisponible);
    expect(await ver(leerArbolId(randomUUID()))).toEqual(noDisponible);
    expect(await ver(leerArbolId("no-es-un-id"))).toEqual(noDisponible);
  });

  it("sin sesión se dice que no hay sesión, también con un id mal formado", async () => {
    const { arbolId } = await conArbol();
    const sinSesion = clienteNuevo();
    const repo = createSupabaseArbolRepository(sinSesion);
    const denegado = { ok: false, motivo: "sin_sesion" };

    expect(await listarPersonas(repo)(arbolId)).toEqual(denegado);
    expect(await listarPersonas(repo)(leerArbolId("no-es-un-id"))).toEqual(denegado);
    expect(await createSupabaseMisArbolesRepository(sinSesion).listar()).toBe("sin_sesion");
  });
});

const nacida = (dato: Persona, nacimiento: string): Persona => ({ ...dato, nacimiento: nacimiento as Persona["nacimiento"] });

/** Un árbol con Juan (1950), Marta (1980, hija de Juan), Ana y Eva, sin más vínculos. */
async function conFamilia() {
  const montado = await conArbol();
  const juan = nacida(persona("Juan"), "1950");
  const marta = nacida(persona("Marta"), "1980");
  const [ana, eva] = [persona("Ana"), persona("Eva")];
  for (const dato of [juan, marta, ana, eva]) await montado.repo.guardar(montado.arbolId, { tipo: "crear_persona", dato });
  await montado.repo.guardar(montado.arbolId, { tipo: "anadir_filiacion", dato: { hijoId: marta.id, progenitorId: juan.id } });
  return { ...montado, juan, marta, ana, eva };
}

const LARGO = "a".repeat(101);

const alta = (una: Persona, otra: Persona, cambios: { tipo?: string; inicio?: string; fin?: string } = {}) => ({
  tipo: "anadir_pareja" as const,
  dato: { personaAId: una.id, personaBId: otra.id, tipo: "casados", inicio: null, fin: null, ...cambios } as Omit<Pareja, "id">,
});

describe("añadir una pareja", () => {
  it("guarda el tipo y las fechas, y se lee con su id", async () => {
    const { repo, arbolId, juan, ana } = await conFamilia();
    const [personaAId, personaBId] = [juan.id, ana.id].sort();

    expect(await repo.guardar(arbolId, alta(juan, ana, { tipo: "pareja_de_hecho", inicio: "1970-05", fin: "1990" }))).toBeNull();

    expect((await abrirConParejas(repo, arbolId)).arbol.parejas).toEqual([
      { id: expect.any(String), personaAId, personaBId, tipo: "pareja_de_hecho", inicio: "1970-05", fin: "1990" },
    ]);
  });

  it.each([
    ["ficha_no_disponible", "ana", "nadie"],
    ["uno_mismo", "ana", "ana"],
    ["pareja_repetida", "eva", "ana"],
    ["parentesco", "marta", "juan"],
    ["no_coincidieron", "juan", "tatarabuela"],
  ] as const)("traduce el rechazo %s", async (motivo, una, otra) => {
    const familia = { ...(await conFamilia()), nadie: persona("Nadie"), tatarabuela: { ...persona("Sara"), defuncion: "1900" as Persona["defuncion"] } };
    await familia.repo.guardar(familia.arbolId, { tipo: "crear_persona", dato: familia.tatarabuela });
    await familia.repo.guardar(familia.arbolId, alta(familia.ana, familia.eva));

    expect(await familia.repo.guardar(familia.arbolId, alta(familia[una], familia[otra]))).toEqual({ motivo });
  });

  it.each([
    [{ tipo: "amigos" }, { tipo: "no_admitido" }],
    [{ inicio: "1990-13" }, { inicio: "no_valida" }],
    [{ inicio: "9999" }, { inicio: "futura" }],
    [{ fin: "ayer" }, { fin: "no_valida" }],
    [{ fin: "9999" }, { fin: "futura" }],
    [{ inicio: "1990", fin: "1989" }, { fin: "anterior_al_inicio" }],
  ])("traduce %j como error del campo, sin nombrar a nadie", async (cambios, errores) => {
    const { repo, arbolId, ana, eva } = await conFamilia();

    expect(await repo.guardar(arbolId, alta(ana, eva, cambios))).toStrictEqual({ motivo: "datos_no_validos", errores });
  });

  it.each([
    [{ inicio: "1949" }, { inicio: "antes_de_nacer" }],
    [{ inicio: "2002" }, { inicio: "tras_morir" }],
    [{ fin: "1949" }, { fin: "antes_de_nacer" }],
    [{ fin: "2002" }, { fin: "tras_morir" }],
  ])("traduce %j como error del campo, con la persona a la que se refiere", async (cambios, errores) => {
    const { repo, arbolId, juan, ana } = await conFamilia();
    await repo.guardar(arbolId, { tipo: "editar_persona", dato: { ...juan, defuncion: "2001" as Persona["defuncion"] } });

    expect(await repo.guardar(arbolId, alta(juan, ana, cambios))).toEqual({ motivo: "datos_no_validos", errores, nombrada: juan.id });
  });

  it("un Lector no la guarda", async () => {
    const { arbolId, ana, eva } = await conFamilia();
    const lector = await cuentaCompleta();
    hacerMiembro(arbolId, lector, "lector");

    const rechazo = await createSupabaseArbolRepository(lector.cliente).guardar(arbolId, alta(ana, eva));

    expect(rechazo).toEqual({ motivo: "sin_permiso" });
  });
});

/** La familia con Ana y Eva casadas desde 1970, y el cambio que se envía sobre esa pareja. */
async function conPareja() {
  const familia = await conFamilia();
  await familia.repo.guardar(familia.arbolId, alta(familia.ana, familia.eva, { inicio: "1970" }));
  const [guardada] = (await abrirConParejas(familia.repo, familia.arbolId)).arbol.parejas;
  const cambio = (dato: { tipo?: string; inicio?: string | null; fin?: string | null } = {}) => ({
    tipo: "cambiar_pareja" as const,
    dato: { id: guardada!.id, tipo: "separados", inicio: null, fin: "1990", ...dato } as Pareja,
  });
  const parejas = async () => (await abrirConParejas(familia.repo, familia.arbolId)).arbol.parejas;
  return { ...familia, guardada: guardada!, cambio, parejas };
}

describe("cambiar una pareja", () => {
  it("guarda el tipo y las fechas, también vacías, y conserva el id y las personas", async () => {
    const { repo, arbolId, guardada, cambio, parejas } = await conPareja();

    expect(await repo.guardar(arbolId, cambio())).toBeNull();

    expect(await parejas()).toEqual([{ ...guardada, tipo: "separados", inicio: null, fin: "1990" }]);
  });
  it.each([
    [{ tipo: "amigos" }, { tipo: "no_admitido" }],
    [{ fin: "1969" }, { fin: "anterior_al_inicio" }],
  ])("traduce %j como error del campo, sin guardar nada", async (cambios, errores) => {
    const { repo, arbolId, guardada, cambio, parejas } = await conPareja();

    expect(await repo.guardar(arbolId, cambio({ inicio: "1970", ...cambios }))).toStrictEqual({ motivo: "datos_no_validos", errores });

    expect(await parejas()).toEqual([guardada]);
  });

  it("una quitada y vuelta a crear no cambia: el id de la anterior ya no existe (RF-39)", async () => {
    const { repo, arbolId, ana, eva, cambio, parejas } = await conPareja();
    ejecutarSql("delete from public.parejas where arbol_id = :'arbol';", { arbol: arbolId });
    await repo.guardar(arbolId, alta(ana, eva, { tipo: "pareja", inicio: "1975" }));
    const nueva = await parejas();

    expect(await repo.guardar(arbolId, cambio())).toEqual({ motivo: "pareja_no_disponible" });

    expect(await parejas()).toEqual(nueva);
  });

  it("de dos cambios queda el último (RF-24)", async () => {
    const { repo, arbolId, guardada, cambio, parejas } = await conPareja();

    await repo.guardar(arbolId, cambio({ tipo: "casados" }));
    await repo.guardar(arbolId, cambio({ tipo: "separados", fin: null }));

    expect(await parejas()).toEqual([{ ...guardada, tipo: "separados", inicio: null, fin: null }]);
  });

  it("un Lector no la cambia: no encuentra la fila, y el caso de uso vuelve a mirar el rol (RF-26)", async () => {
    const { arbolId, guardada, cambio, parejas } = await conPareja();
    const lector = await cuentaCompleta();
    hacerMiembro(arbolId, lector, "lector");

    const rechazo = await createSupabaseArbolRepository(lector.cliente).guardar(arbolId, cambio());

    expect(rechazo).toEqual({ motivo: "pareja_no_disponible" });
    expect(await parejas()).toEqual([guardada]);
  });

});

describe("quitar una pareja", () => {
  const quitar = (id: Pareja["id"]) => ({ tipo: "quitar_pareja" as const, dato: { id } });

  it("borra solo esa, y quedan las personas y las demás parejas (RF-21)", async () => {
    const { repo, arbolId, ana, juan, guardada, parejas } = await conPareja();
    await repo.guardar(arbolId, alta(ana, juan));
    const otra = (await parejas()).find(({ id }) => id !== guardada.id)!;
    const antes = (await abrir(repo, arbolId)).arbol;

    expect(await repo.guardar(arbolId, quitar(guardada.id))).toBeNull();

    expect(await parejas()).toEqual([otra]);
    expect((await abrir(repo, arbolId)).arbol).toEqual(antes);
  });

  it("una que ya no está no toca la que se creó después (RF-39)", async () => {
    const { repo, arbolId, ana, eva, guardada, parejas } = await conPareja();
    expect(await repo.guardar(arbolId, quitar(guardada.id))).toBeNull();
    await repo.guardar(arbolId, alta(ana, eva, { tipo: "pareja" }));
    const nueva = await parejas();

    expect(await repo.guardar(arbolId, quitar(guardada.id))).toEqual({ motivo: "pareja_no_disponible" });

    expect(await parejas()).toEqual(nueva);
  });

  it("un Lector no la quita: no encuentra la fila (RF-26)", async () => {
    const { arbolId, guardada, parejas } = await conPareja();
    const lector = await cuentaCompleta();
    hacerMiembro(arbolId, lector, "lector");

    const rechazo = await createSupabaseArbolRepository(lector.cliente).guardar(arbolId, quitar(guardada.id));

    expect(rechazo).toEqual({ motivo: "pareja_no_disponible" });
    expect(await parejas()).toEqual([guardada]);
  });
});

describe("los rechazos de una ficha", () => {
  it.each([
    [{ nombre: "" }, { nombre: "obligatorio" }],
    [{ nombre: LARGO }, { nombre: "demasiado_largo" }],
    [{ apellidos: LARGO }, { apellidos: "demasiado_largo" }],
    [{ nacimiento: "1950-13" }, { nacimiento: "no_valida" }],
    [{ nacimiento: "9999" }, { nacimiento: "futura" }],
    [{ defuncion: "ayer" }, { defuncion: "no_valida" }],
    [{ defuncion: "9999" }, { defuncion: "futura" }],
    [{ nacimiento: "1950", defuncion: "1949" }, { defuncion: "anterior_al_nacimiento" }],
  ])("al crear y al editar, %j se traduce como error del campo", async (cambios, errores) => {
    const { repo, arbolId } = await conArbol();
    const valida = persona("Juan");
    await repo.guardar(arbolId, { tipo: "crear_persona", dato: valida });
    const dato = { ...valida, ...cambios } as Persona;
    const rechazo = { motivo: "datos_no_validos", errores };

    expect(await repo.guardar(arbolId, { tipo: "crear_persona", dato: { ...dato, id: persona("Otra").id } })).toEqual(rechazo);
    expect(await repo.guardar(arbolId, { tipo: "editar_persona", dato })).toEqual(rechazo);
  });

  it("la ficha 501 no cabe", async () => {
    const { repo, arbolId } = await conArbol();
    ejecutarSql("insert into public.personas (arbol_id, nombre) select :'arbol', 'Persona' from generate_series(1, 500);", {
      arbol: arbolId,
    });

    expect(await repo.guardar(arbolId, { tipo: "crear_persona", dato: persona("Juan") })).toEqual({ motivo: "limite_de_fichas" });
  });
});

describe("editar una ficha", () => {
  it("guarda los cuatro datos", async () => {
    const { repo, arbolId, ana } = await conFamilia();
    const cambiada: Persona = { ...nacida(ana, "1952-05-01"), nombre: "Anita", apellidos: "Mar" };

    expect(await repo.guardar(arbolId, { tipo: "editar_persona", dato: cambiada })).toBeNull();
    expect((await abrir(repo, arbolId)).arbol.personas).toContainEqual(cambiada);
  });

  it("si la ficha no está en el árbol, no está disponible", async () => {
    const { repo, arbolId } = await conArbol();

    expect(await repo.guardar(arbolId, { tipo: "editar_persona", dato: persona("Nadie") })).toEqual({
      motivo: "ficha_no_disponible",
    });
  });

  it.each(["juan", "marta"] as const)("los 12 años al editar a %s nombran el vínculo", async (quien) => {
    const familia = await conFamilia();
    const { repo, arbolId, juan, marta } = familia;
    const dato = nacida(familia[quien], quien === "juan" ? "1975" : "1955");

    expect(await repo.guardar(arbolId, { tipo: "editar_persona", dato })).toEqual({
      motivo: "edad_minima",
      vinculo: { hijoId: marta.id, progenitorId: juan.id },
    });
  });
});

describe("editar una ficha con parejas", () => {
  it.each([
    [{ nacimiento: "1975" }, { nacimiento: "tras_inicio" }],
    [{ defuncion: "1960" }, { defuncion: "antes_del_inicio" }],
  ])("%j: traduce el rechazo y da el id de la pareja", async (fechas, errores) => {
    const { repo, arbolId, juan, ana } = await conFamilia();
    parejaSinComprobar(arbolId, juan.id, ana.id, "1970");

    const dato = { ...ana, ...fechas } as Persona;

    expect(await repo.guardar(arbolId, { tipo: "editar_persona", dato })).toEqual({
      motivo: "datos_no_validos",
      errores,
      nombrada: juan.id,
    });
  });
});

describe("los progenitores", () => {
  it.each([
    ["ficha_no_disponible", "ana", "nadie"],
    ["uno_mismo", "ana", "ana"],
    ["vinculo_repetido", "marta", "juan"],
    ["ciclo", "juan", "marta"],
  ] as const)("%s", async (motivo, hijo, progenitor) => {
    const familia = { ...(await conFamilia()), nadie: persona("Nadie") };
    const dato = { hijoId: familia[hijo].id, progenitorId: familia[progenitor].id };

    expect(await familia.repo.guardar(familia.arbolId, { tipo: "anadir_filiacion", dato })).toEqual({ motivo });
  });

  it("maximo_progenitores y edad_minima", async () => {
    const { repo, arbolId, marta, ana, eva, juan } = await conFamilia();
    const anadir = (hijo: Persona, progenitor: Persona) =>
      repo.guardar(arbolId, { tipo: "anadir_filiacion", dato: { hijoId: hijo.id, progenitorId: progenitor.id } });

    expect(await anadir(marta, ana)).toBeNull();
    expect(await anadir(marta, eva)).toEqual({ motivo: "maximo_progenitores" });
    expect(await anadir(juan, nacida(marta, "1980"))).toEqual({ motivo: "ciclo" });
    await repo.guardar(arbolId, { tipo: "editar_persona", dato: nacida(eva, "1975") });
    expect(await anadir(eva, marta)).toEqual({ motivo: "edad_minima" });
  });

  it("pareja_parentesco trae las dos personas de la pareja", async () => {
    const { repo, arbolId, juan, ana } = await conFamilia();
    await repo.guardar(arbolId, alta(juan, ana));
    const dato = { hijoId: ana.id, progenitorId: juan.id };

    const rechazo = await repo.guardar(arbolId, { tipo: "anadir_filiacion", dato });

    expect(rechazo).toEqual({ motivo: "pareja_parentesco", pareja: [juan.id, ana.id].sort() });
  });

  it("se quitan, y quitar el que ya no está se dice", async () => {
    const { repo, arbolId, marta, juan } = await conFamilia();
    const quitar = { tipo: "quitar_filiacion", dato: { hijoId: marta.id, progenitorId: juan.id } } as const;

    expect(await repo.guardar(arbolId, quitar)).toBeNull();
    expect((await abrir(repo, arbolId)).arbol.filiaciones).toEqual([]);
    expect(await repo.guardar(arbolId, quitar)).toEqual({ motivo: "ficha_no_disponible" });
  });
});

describe("el nombre del árbol", () => {
  it("se cambia", async () => {
    const { repo, arbolId } = await conArbol();

    expect(await repo.guardar(arbolId, { tipo: "renombrar", dato: nombre("Familia Mar") })).toBeNull();
    expect((await abrir(repo, arbolId)).nombre).toBe("Familia Mar");
  });

  it.each([
    ["", "obligatorio"],
    [LARGO, "demasiado_largo"],
  ])("«%s» se rechaza al crear y al cambiarlo", async (texto, error) => {
    const { repo, arbolId } = await conArbol();
    const sinArbol = createSupabaseMisArbolesRepository((await cuentaCompleta()).cliente);
    const rechazo = { motivo: "datos_no_validos", errores: { nombre: error } };

    expect(await repo.guardar(arbolId, { tipo: "renombrar", dato: texto as NombreArbol })).toEqual(rechazo);
    expect(await sinArbol.crear(texto as NombreArbol)).toEqual(rechazo);
  });
});

describe("quien no puede", () => {
  it("un Lector no escribe nada", async () => {
    const { arbolId, marta, juan, ana } = await conFamilia();
    const lector = await cuentaCompleta();
    hacerMiembro(arbolId, lector, "lector");
    const repo = createSupabaseArbolRepository(lector.cliente);
    const sinPermiso = { motivo: "sin_permiso" };
    const vinculo = { hijoId: marta.id, progenitorId: juan.id };

    expect((await abrir(repo, arbolId)).rol).toBe("lector");
    expect(await repo.guardar(arbolId, { tipo: "crear_persona", dato: persona("Juan") })).toEqual(sinPermiso);
    expect(await repo.guardar(arbolId, { tipo: "anadir_filiacion", dato: { hijoId: ana.id, progenitorId: juan.id } })).toEqual(sinPermiso);
    expect(await repo.guardar(arbolId, { tipo: "renombrar", dato: nombre("Otro") })).toEqual(sinPermiso);
    // En un cambio o un borrado, RLS no da error: no encuentra la fila. El caso de uso vuelve a mirar el rol
    const noEsta = { motivo: "ficha_no_disponible" };
    expect(await repo.guardar(arbolId, { tipo: "editar_persona", dato: ana })).toEqual(noEsta);
    expect(await repo.guardar(arbolId, { tipo: "quitar_filiacion", dato: vinculo })).toEqual(noEsta);
  });

  it("no se crea un segundo árbol propio", async () => {
    const { mios } = await conArbol();

    expect(await mios.crear(nombre("Familia Mar"))).toEqual({ motivo: "limite_de_arboles" });
  });

  it("sin sesión no se crea un árbol", async () => {
    const mios = createSupabaseMisArbolesRepository(clienteNuevo());

    expect(await mios.crear(nombre("Familia Mar"))).toEqual({ motivo: "sin_sesion" });
  });
});

describe("lo que no es un rechazo esperado", () => {
  it("se lanza como error técnico", async () => {
    const { repo, arbolId } = await conArbol();
    const juan = persona("Juan");
    await repo.guardar(arbolId, { tipo: "crear_persona", dato: juan });
    const pendiente = createSupabaseMisArbolesRepository((await cuentaNueva()).cliente);

    await expect(repo.guardar(arbolId, { tipo: "crear_persona", dato: juan })).rejects.toThrow("23505");
    await expect(pendiente.crear(nombre("Familia Mar"))).rejects.toThrow("cuenta_pendiente");
  });
});

// Cada persona, desde la tercera, es hija de las dos anteriores: 1 + 2 × 498 vínculos, el máximo sin ciclos
const VINCULOS_DE_500 = `
  insert into public.filiaciones (arbol_id, hijo_id, progenitor_id)
  with numeradas as (select id, row_number() over (order by id) as n from public.personas where arbol_id = :'arbol')
  select :'arbol', h.id, p.id from numeradas h join numeradas p on p.n between h.n - 2 and h.n - 1 order by h.n, p.n;`;

describe("un árbol al límite", () => {
  it("500 fichas con todos sus vínculos se leen enteras", async () => {
    const { repo, arbolId } = await conArbol();
    ejecutarSql("insert into public.personas (arbol_id, nombre) select :'arbol', 'Persona' from generate_series(1, 500);", {
      arbol: arbolId,
    });
    ejecutarSql(VINCULOS_DE_500, { arbol: arbolId });

    const { arbol } = await abrir(repo, arbolId);

    expect(arbol.personas).toHaveLength(500);
    expect(arbol.filiaciones).toHaveLength(997);
  }, 30_000);
});

/** La sesión de una cuenta con árbol, pero lo que responde la API de datos lo decide el test. */
async function conRespuestas(responder: (url: string) => Response) {
  const { cuenta, arbolId } = await conArbol();
  const { data } = await cuenta.cliente.auth.getSession();
  const cliente = clienteNuevo("publica", async (url, init) =>
    String(url).includes("/rest/v1/") ? responder(String(url)) : fetch(url, init),
  );
  await cliente.auth.setSession(data.session!);
  return { arbolId, repo: createSupabaseArbolRepository(cliente), mios: createSupabaseMisArbolesRepository(cliente) };
}

function sinRed(): Response {
  throw new TypeError("fetch failed");
}

describe("si la base de datos no responde", () => {
  it("se lanza: no es un árbol que no está disponible, ni una lista vacía", async () => {
    const { repo, mios, arbolId } = await conRespuestas(sinRed);

    await expect(repo.abrir(arbolId)).rejects.toThrow("fetch failed");
    await expect(mios.listar()).rejects.toThrow("fetch failed");
    await expect(repo.guardar(arbolId, { tipo: "crear_persona", dato: persona("Juan") })).rejects.toThrow("fetch failed");
    await expect(mios.crear(nombre("Familia Mar"))).rejects.toThrow("fetch failed");
  }, 60_000);
});

const ID = "00000000-0000-4000-8000-000000000001";
const FICHA = { id: ID, nombre: "Juan", apellidos: "", nacimiento: null, defuncion: null };

type Filas = { rol?: string; persona?: object; filiacion?: object; id?: string };

/** Lo que las claves y los triggers impiden guardar: solo se puede simular respondiendo por la base de datos. */
function filas({ rol = "propietario", persona: ficha = {}, filiacion, id = ID }: Filas) {
  return (url: string): Response => {
    if (url.includes("limite_arboles_propios")) return Response.json(1);
    const comun = { id, nombre: "Familia Robles", creado_en: "2026-12-30T10:00:00+00:00", miembros: [{ rol }] };
    return Response.json([{ ...comun, personas: [{ ...FICHA, ...ficha }], filiaciones: filiacion ? [filiacion] : [] }]);
  };
}

describe("lo que llega de la base de datos se comprueba", () => {
  it.each<[string, Filas]>([
    ["el id de una ficha", { persona: { id: "7" } }],
    ["un nacimiento", { persona: { nacimiento: "1950-13" } }],
    ["una defunción", { persona: { defuncion: "ayer" } }],
    ["el id de un vínculo", { filiacion: { hijo_id: ID, progenitor_id: "7" } }],
  ])("%s que no vale es un dato corrupto", async (_caso, cambios) => {
    const { repo, arbolId } = await conRespuestas(filas(cambios));

    await expect(repo.abrir(arbolId)).rejects.toMatchObject({ code: "arbol.datos_corruptos" });
  });

  it("también el id de un árbol de la lista", async () => {
    const { mios } = await conRespuestas(filas({ id: "7" }));

    await expect(mios.listar()).rejects.toMatchObject({ code: "arbol.datos_corruptos" });
  });

  it("un rol desconocido no permite nada y ese árbol no sale en la lista", async () => {
    const { repo, mios, arbolId } = await conRespuestas(filas({ rol: "invitado" }));

    expect(await repo.abrir(arbolId)).toMatchObject({ rol: null });
    expect(await mios.listar()).toEqual({ arboles: [], limite: 1 });
  });
});
