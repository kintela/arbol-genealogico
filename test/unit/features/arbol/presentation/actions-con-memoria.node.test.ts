import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PersonaId } from "@/features/arbol/domain/persona-id";
import type { Almacen } from "@/features/arbol/infrastructure/in-memory-arbol-repository";
import { repositorioDe } from "../../../../utils/arboles-en-memoria";
import { almacenDe, ARBOL, OTRO_ARBOL } from "../application/datos";

// Composición y memoria REALES: solo se simulan Supabase, la caché de Next y las métricas.
vi.mock("next/cache", () => ({ io: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("@/shared/observability/track");
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/features/arbol/infrastructure/supabase-arbol-repository", () => ({
  createSupabaseArbolRepository: () => repositorioDe(() => mundo.sesion, () => mundo.almacenes),
}));

const mundo: { sesion: boolean; almacenes: Almacen[] } = { sesion: true, almacenes: [] };

let app: typeof import("@/features/arbol/presentation/actions") & typeof import("@/features/arbol/composition");

beforeEach(async () => {
  mundo.sesion = true;
  mundo.almacenes = [almacenDe()];
  app = {
    ...(await import("@/features/arbol/presentation/actions")),
    ...(await import("@/features/arbol/composition")),
  };
});

afterEach(() => {
  vi.useRealTimers();
});

function formulario(campos: Record<string, string>): FormData {
  const datos = new FormData();
  for (const [campo, valor] of Object.entries(campos)) datos.set(campo, valor);
  return datos;
}

async function crear(nombre: string, nacimiento = ""): Promise<PersonaId> {
  const resultado = await app.crearPersonaAction(ARBOL, formulario({ nombre, nacimiento }));
  if (!resultado.ok) throw new Error(`No se ha creado ${nombre}: ${resultado.motivo}`);
  return resultado.id;
}

const anadir = (hijoId: string, progenitorId: string) => app.anadirProgenitorAction(ARBOL, hijoId, formulario({ progenitorId }));

const foto = () => structuredClone(mundo.almacenes[0]?.arbol);

async function ficha(id: PersonaId) {
  const resultado = await app.verFicha(ARBOL, id);
  if (!resultado.ok || !resultado.ficha) throw new Error("Ficha no disponible");
  return resultado.ficha;
}

const nombresDe = (personas: readonly { nombre: string }[]) => personas.map((persona) => persona.nombre).sort();

/** Ana, hija de Luis y de Eva. */
async function anaConLuisYEva() {
  const ana = await crear("Ana");
  const luis = await crear("Luis");
  const eva = await crear("Eva");
  await anadir(ana, luis);
  await anadir(ana, eva);
  return { ana, luis, eva };
}

describe("anadirProgenitorAction sobre el árbol real", () => {
  it("rechaza a uno mismo sin cambiar el árbol (RF-11)", async () => {
    const ana = await crear("Ana");
    const antes = foto();

    expect(await anadir(ana, ana)).toEqual({ ok: false, motivo: "uno_mismo" });
    expect(foto()).toEqual(antes);
  });

  it("rechaza un vínculo repetido sin cambiar el árbol (RF-12)", async () => {
    const ana = await crear("Ana");
    const luis = await crear("Luis");
    await anadir(ana, luis);
    const antes = foto();

    expect(await anadir(ana, luis)).toEqual({ ok: false, motivo: "vinculo_repetido" });
    expect(foto()).toEqual(antes);
  });

  it("rechaza un tercer progenitor sin cambiar el árbol (RF-9)", async () => {
    const { ana } = await anaConLuisYEva();
    const juan = await crear("Juan");
    const antes = foto();

    expect(await anadir(ana, juan)).toEqual({ ok: false, motivo: "maximo_progenitores" });
    expect(foto()).toEqual(antes);
  });
});

describe("los 12 años sobre el árbol real", () => {
  it("no añade un progenitor que no puede ser 12 años mayor (RF-34)", async () => {
    const ana = await crear("Ana", "1867");
    const luis = await crear("Luis", "1900");
    const antes = foto();

    expect(await anadir(ana, luis)).toEqual({ ok: false, motivo: "edad_minima" });
    expect(foto()).toEqual(antes);
  });

  it("no guarda ningún cambio de la ficha y devuelve los nombres guardados (RF-35)", async () => {
    const ana = await crear("Ana", "1867");
    const luis = await crear("Luis", "1840");
    await anadir(ana, luis);
    const antes = foto();

    const resultado = await app.editarPersonaAction(ARBOL, luis, formulario({ nombre: "Lucas", nacimiento: "1900" }));

    expect(resultado).toEqual({
      ok: false,
      motivo: "datos_no_validos",
      errores: {},
      vinculo: { progenitor: { nombre: "Luis", apellidos: "" }, hijo: { nombre: "Ana", apellidos: "" } },
    });
    expect(foto()).toEqual(antes);
  });
});

describe("ficha con datos no válidos sobre el árbol real", () => {
  it("no crea la ficha", async () => {
    const antes = foto();

    const resultado = await app.crearPersonaAction(ARBOL, formulario({ nombre: "  ", nacimiento: "ayer" }));

    expect(resultado).toEqual({ ok: false, motivo: "datos_no_validos", errores: { nombre: "obligatorio", nacimiento: "no_valida" } });
    expect(foto()).toEqual(antes);
  });

  it("no cambia la ficha al editarla", async () => {
    const ana = await crear("Ana", "1867");
    const antes = foto();

    const resultado = await app.editarPersonaAction(ARBOL, ana, formulario({ nombre: "Anna", nacimiento: "1867", defuncion: "1800" }));

    expect(resultado).toEqual({ ok: false, motivo: "datos_no_validos", errores: { defuncion: "anterior_al_nacimiento" } });
    expect(foto()).toEqual(antes);
  });
});

describe("«hoy» es la fecha de Madrid (RF-20)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-28T23:30:00Z"));
  });

  it("a las 23:30 UTC del 28 admite un nacimiento el 29, al crear y al editar", async () => {
    const ana = await crear("Ana", "2026-12-29");

    expect(await app.editarPersonaAction(ARBOL, ana, formulario({ nombre: "Ana", nacimiento: "2026-12-29" }))).toEqual({ ok: true });
  });

  it("rechaza el 30, que en Madrid todavía es futuro", async () => {
    const resultado = await app.crearPersonaAction(ARBOL, formulario({ nombre: "Ana", nacimiento: "2026-12-30" }));

    expect(resultado).toEqual({ ok: false, motivo: "datos_no_validos", errores: { nacimiento: "futura" } });
  });
});

describe("quitar un progenitor", () => {
  it("quitando a Luis y añadiendo a Juan, Ana queda con Eva y Juan (RF-14)", async () => {
    const { ana, luis } = await anaConLuisYEva();
    const juan = await crear("Juan");

    await app.quitarProgenitorAction(ARBOL, ana, luis);
    await anadir(ana, juan);

    expect(nombresDe((await ficha(ana)).progenitores)).toEqual(["Eva", "Juan"]);
  });

  it("tras quitar a Luis vuelve a poderse añadir (RF-29)", async () => {
    const { ana, luis } = await anaConLuisYEva();
    expect((await ficha(ana)).puedeAnadirProgenitor).toBe(false);

    await app.quitarProgenitorAction(ARBOL, ana, luis);

    const despues = await ficha(ana);
    expect(despues.puedeAnadirProgenitor).toBe(true);
    expect(nombresDe(despues.candidatos)).toEqual(["Luis"]);
    expect(await anadir(ana, luis)).toEqual({ ok: true });
  });
});

describe("acciones con un id mal formado sobre el árbol real (RF-42)", () => {
  const MAL = "no-es-un-id";
  const NO_DISPONIBLE = { ok: false, motivo: "ficha_no_disponible" };

  it("responden que no está disponible y no cambian nada", async () => {
    const { ana } = await anaConLuisYEva();
    const antes = foto();

    expect(await app.editarPersonaAction(ARBOL, MAL, formulario({ nombre: "Anna" }))).toEqual(NO_DISPONIBLE);
    expect(await anadir(MAL, ana)).toEqual(NO_DISPONIBLE);
    expect(await app.quitarProgenitorAction(ARBOL, MAL, ana)).toEqual(NO_DISPONIBLE);
    expect(foto()).toEqual(antes);
  });

  it("si lo mal formado es el progenitor elegido, falta el progenitor", async () => {
    const ana = await crear("Ana");
    const antes = foto();

    expect(await anadir(ana, MAL)).toEqual({ ok: false, motivo: "progenitor_no_disponible" });
    expect(foto()).toEqual(antes);
  });
});

/** Las cuatro operaciones sobre las fichas, contra el árbol que se diga. */
const operaciones = (arbolId: string, ana: PersonaId, luis: PersonaId) => [
  () => app.crearPersonaAction(arbolId, formulario({ nombre: "Eva" })),
  () => app.editarPersonaAction(arbolId, ana, formulario({ nombre: "" })),
  () => app.anadirProgenitorAction(arbolId, ana, formulario({ progenitorId: luis })),
  () => app.quitarProgenitorAction(arbolId, ana, luis),
];

const responder = async (arbolId: string, ana: PersonaId, luis: PersonaId) => {
  const respuestas = [];
  for (const operacion of operaciones(arbolId, ana, luis)) respuestas.push(await operacion());
  return respuestas;
};

describe("sin sesión (RF-48)", () => {
  it("cada acción la exige, antes que cualquier otra regla, y no cambia nada", async () => {
    const ana = await crear("Ana");
    const luis = await crear("Luis");
    const antes = foto();
    mundo.sesion = false;

    expect(await responder(ARBOL, ana, luis)).toEqual(Array(4).fill({ ok: false, motivo: "sin_sesion" }));
    expect(foto()).toEqual(antes);
  });
});

describe("un árbol que no es de quien pregunta (RF-27)", () => {
  it.each([
    ["ajeno o inexistente", OTRO_ARBOL],
    ["con un id mal formado", "no-es-un-id"],
  ])("si es %s, cada acción responde igual y no cambia nada", async (_caso, arbolId) => {
    const ana = await crear("Ana");
    const luis = await crear("Luis");
    const antes = foto();

    expect(await responder(arbolId, ana, luis)).toEqual(Array(4).fill({ ok: false, motivo: "arbol_no_disponible" }));
    expect(foto()).toEqual(antes);
  });
});

describe("una ficha de otro árbol propio", () => {
  it("no está disponible dentro de este", async () => {
    const juan = await crear("Juan");
    mundo.almacenes.push(almacenDe(undefined, { id: OTRO_ARBOL }));
    const antes = foto();

    expect(await app.editarPersonaAction(OTRO_ARBOL, juan, formulario({ nombre: "Pedro" }))).toEqual({
      ok: false,
      motivo: "ficha_no_disponible",
    });
    expect(await app.verFicha(OTRO_ARBOL, juan)).toEqual({ ok: true, rol: "propietario", ficha: null });
    expect(foto()).toEqual(antes);
  });
});

describe("un Editor que pasa a Lector con la edición abierta (RF-25)", () => {
  it("no puede guardar y la ficha no cambia", async () => {
    Object.assign(mundo.almacenes[0]!, { rol: "editor" });
    const juan = await crear("Juan");
    Object.assign(mundo.almacenes[0]!, { rol: "lector" });
    const antes = foto();

    const resultado = await app.editarPersonaAction(ARBOL, juan, formulario({ nombre: "Juanito" }));

    expect(resultado).toEqual({ ok: false, motivo: "sin_permiso" });
    expect(foto()).toEqual(antes);
  });
});
