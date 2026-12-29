import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Composición y memoria REALES: solo se simulan la caché de Next y las métricas.
vi.mock("next/cache", () => ({ io: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("@/shared/observability/track");

/** Como un reinicio del servidor: almacén vacío y módulos evaluados de nuevo. */
async function arrancar() {
  globalThis.almacenDelArbol = undefined;
  vi.resetModules();
  const acciones = await import("@/features/arbol/presentation/actions");
  const consultas = await import("@/features/arbol/composition");
  return { ...acciones, ...consultas };
}

let app: Awaited<ReturnType<typeof arrancar>>;

beforeEach(async () => {
  app = await arrancar();
});

afterEach(() => {
  vi.useRealTimers();
});

function formulario(campos: Record<string, string>): FormData {
  const datos = new FormData();
  for (const [campo, valor] of Object.entries(campos)) datos.set(campo, valor);
  return datos;
}

async function crear(nombre: string, nacimiento = ""): Promise<string> {
  const resultado = await app.crearPersonaAction(formulario({ nombre, nacimiento }));
  if (!resultado.ok) throw new Error(`No se ha creado ${nombre}: ${resultado.motivo}`);
  return resultado.id;
}

const anadir = (hijoId: string, progenitorId: string) => app.anadirProgenitorAction(hijoId, formulario({ progenitorId }));

const foto = () => structuredClone(globalThis.almacenDelArbol?.arbol);

async function ficha(id: string) {
  const resultado = await app.verFicha(id);
  if (!resultado) throw new Error("Ficha no disponible");
  return resultado;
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

    const resultado = await app.editarPersonaAction(luis, formulario({ nombre: "Lucas", nacimiento: "1900" }));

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

    const resultado = await app.crearPersonaAction(formulario({ nombre: "  ", nacimiento: "ayer" }));

    expect(resultado).toEqual({ ok: false, motivo: "datos_no_validos", errores: { nombre: "obligatorio", nacimiento: "no_valida" } });
    expect(foto()).toEqual(antes);
  });

  it("no cambia la ficha al editarla", async () => {
    const ana = await crear("Ana", "1867");
    const antes = foto();

    const resultado = await app.editarPersonaAction(ana, formulario({ nombre: "Anna", nacimiento: "1867", defuncion: "1800" }));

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

    expect(await app.editarPersonaAction(ana, formulario({ nombre: "Ana", nacimiento: "2026-12-29" }))).toEqual({ ok: true });
  });

  it("rechaza el 30, que en Madrid todavía es futuro", async () => {
    const resultado = await app.crearPersonaAction(formulario({ nombre: "Ana", nacimiento: "2026-12-30" }));

    expect(resultado).toEqual({ ok: false, motivo: "datos_no_validos", errores: { nacimiento: "futura" } });
  });
});

describe("identidad de las fichas tras un reinicio (RF-33)", () => {
  it("un id antiguo no modifica a la persona creada después", async () => {
    const ana = await crear("Ana");
    app = await arrancar();
    const juan = await crear("Juan");
    const antes = foto();

    const resultado = await app.editarPersonaAction(ana, formulario({ nombre: "Anna" }));

    expect(juan).not.toBe(ana);
    expect(resultado).toEqual({ ok: false, motivo: "ficha_no_disponible" });
    expect(foto()).toEqual(antes);
  });
});

describe("quitar un progenitor", () => {
  it("quitando a Luis y añadiendo a Juan, Ana queda con Eva y Juan (RF-14)", async () => {
    const { ana, luis } = await anaConLuisYEva();
    const juan = await crear("Juan");

    await app.quitarProgenitorAction(ana, luis);
    await anadir(ana, juan);

    expect(nombresDe((await ficha(ana)).progenitores)).toEqual(["Eva", "Juan"]);
  });

  it("tras quitar a Luis vuelve a poderse añadir (RF-29)", async () => {
    const { ana, luis } = await anaConLuisYEva();
    expect((await ficha(ana)).puedeAnadirProgenitor).toBe(false);

    await app.quitarProgenitorAction(ana, luis);

    const despues = await ficha(ana);
    expect(despues.puedeAnadirProgenitor).toBe(true);
    expect(nombresDe(despues.candidatos)).toEqual(["Luis"]);
    expect(await anadir(ana, luis)).toEqual({ ok: true });
  });
});
