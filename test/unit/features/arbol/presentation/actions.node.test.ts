import { revalidatePath } from "next/cache";
import { describe, expect, it, vi } from "vitest";
import { anadirProgenitor, crearPersona, editarPersona, quitarProgenitor } from "@/features/arbol/composition";
import { anadirProgenitorAction, crearPersonaAction, editarPersonaAction, quitarProgenitorAction } from "@/features/arbol/presentation/actions";
import { trackBusinessMetric } from "@/shared/observability/track";

vi.mock("@/features/arbol/composition");
vi.mock("@/shared/observability/track");
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

function formulario(campos: Record<string, string>): FormData {
  const datos = new FormData();
  for (const [campo, valor] of Object.entries(campos)) datos.set(campo, valor);
  return datos;
}

describe("crearPersonaAction", () => {
  it("guarda, cuenta la ficha y revalida toda la aplicación", async () => {
    vi.mocked(crearPersona).mockResolvedValue({ ok: true, id: "p1" });

    const resultado = await crearPersonaAction(formulario({ nombre: "Ana", nacimiento: "1867" }));

    expect(resultado).toEqual({ ok: true, id: "p1" });
    expect(crearPersona).toHaveBeenCalledWith({ nombre: "Ana", apellidos: "", nacimiento: "1867", defuncion: "" });
    expect(trackBusinessMetric).toHaveBeenCalledWith("arbol.ficha_guardada", 1, { operacion: "crear" });
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });
});

describe("crearPersonaAction con rechazo", () => {
  it("cuenta un motivo por campo con error y no revalida", async () => {
    const rechazo = { ok: false, motivo: "datos_no_validos", errores: { nombre: "obligatorio", nacimiento: "no_valida" } } as const;
    vi.mocked(crearPersona).mockResolvedValue(rechazo);

    expect(await crearPersonaAction(formulario({}))).toEqual(rechazo);
    expect(vi.mocked(trackBusinessMetric).mock.calls).toEqual([
      ["arbol.rechazo", 1, { motivo: "nombre.obligatorio" }],
      ["arbol.rechazo", 1, { motivo: "nacimiento.no_valida" }],
    ]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("crearPersonaAction con el árbol lleno", () => {
  it("cuenta el límite como motivo", async () => {
    vi.mocked(crearPersona).mockResolvedValue({ ok: false, motivo: "limite_de_fichas" });

    await crearPersonaAction(formulario({ nombre: "Ana" }));

    expect(vi.mocked(trackBusinessMetric).mock.calls).toEqual([["arbol.rechazo", 1, { motivo: "limite_de_fichas" }]]);
  });
});

describe("editarPersonaAction", () => {
  it("guarda sobre la ficha indicada, cuenta la edición y revalida", async () => {
    vi.mocked(editarPersona).mockResolvedValue({ ok: true });

    expect(await editarPersonaAction("p1", formulario({ nombre: "Anna" }))).toEqual({ ok: true });
    expect(editarPersona).toHaveBeenCalledWith("p1", { nombre: "Anna", apellidos: "", nacimiento: "", defuncion: "" });
    expect(trackBusinessMetric).toHaveBeenCalledWith("arbol.ficha_guardada", 1, { operacion: "editar" });
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });
});

describe("editarPersonaAction con rechazo", () => {
  it("cuenta los errores de los campos y no revalida", async () => {
    vi.mocked(editarPersona).mockResolvedValue({ ok: false, motivo: "datos_no_validos", errores: { defuncion: "futura" } });

    await editarPersonaAction("p1", formulario({}));

    expect(vi.mocked(trackBusinessMetric).mock.calls).toEqual([["arbol.rechazo", 1, { motivo: "defuncion.futura" }]]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("cuenta los 12 años junto a los demás errores (RF-35)", async () => {
    const vinculo = { progenitor: { nombre: "Luis", apellidos: "Robles" }, hijo: { nombre: "Ana", apellidos: "Vega" } };
    const rechazo = { ok: false, motivo: "datos_no_validos", errores: { nombre: "obligatorio" }, vinculo } as const;
    vi.mocked(editarPersona).mockResolvedValue(rechazo);

    expect(await editarPersonaAction("p1", formulario({}))).toEqual(rechazo);
    expect(vi.mocked(trackBusinessMetric).mock.calls).toEqual([
      ["arbol.rechazo", 1, { motivo: "nombre.obligatorio" }],
      ["arbol.rechazo", 1, { motivo: "nacimiento.edad_minima" }],
    ]);
  });

  it("cuenta que la ficha no está disponible al guardar", async () => {
    vi.mocked(editarPersona).mockResolvedValue({ ok: false, motivo: "ficha_no_disponible" });

    expect(await editarPersonaAction("p1", formulario({}))).toEqual({ ok: false, motivo: "ficha_no_disponible" });
    expect(vi.mocked(trackBusinessMetric).mock.calls).toEqual([["arbol.ficha_no_disponible", 1, { paso: "guardar" }]]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("editarPersonaAction con un id que no es texto", () => {
  it("lo trata como vacío", async () => {
    vi.mocked(editarPersona).mockResolvedValue({ ok: false, motivo: "ficha_no_disponible" });

    await editarPersonaAction({ id: "p1" } as unknown as string, formulario({}));

    expect(editarPersona).toHaveBeenCalledWith("", expect.anything());
  });
});

describe("anadirProgenitorAction", () => {
  it("vincula al progenitor elegido, lo cuenta y revalida", async () => {
    vi.mocked(anadirProgenitor).mockResolvedValue({ ok: true });

    expect(await anadirProgenitorAction("hijo", formulario({ progenitorId: "madre" }))).toEqual({ ok: true });
    expect(anadirProgenitor).toHaveBeenCalledWith({ hijoId: "hijo", progenitorId: "madre" });
    expect(vi.mocked(trackBusinessMetric).mock.calls).toEqual([["arbol.progenitor_anadido"]]);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });
});

describe("anadirProgenitorAction con rechazo", () => {
  it.each(["uno_mismo", "vinculo_repetido", "maximo_progenitores", "ciclo", "edad_minima"] as const)("cuenta el motivo %s y no revalida", async (motivo) => {
    vi.mocked(anadirProgenitor).mockResolvedValue({ ok: false, motivo });

    expect(await anadirProgenitorAction("hijo", formulario({ progenitorId: "madre" }))).toEqual({ ok: false, motivo });
    expect(vi.mocked(trackBusinessMetric).mock.calls).toEqual([["arbol.rechazo", 1, { motivo }]]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("anadirProgenitorAction cuando falta una ficha", () => {
  it.each(["ficha_no_disponible", "progenitor_no_disponible"] as const)("cuenta %s en el paso de añadir", async (motivo) => {
    vi.mocked(anadirProgenitor).mockResolvedValue({ ok: false, motivo });

    await anadirProgenitorAction("hijo", formulario({ progenitorId: "madre" }));

    expect(vi.mocked(trackBusinessMetric).mock.calls).toEqual([["arbol.ficha_no_disponible", 1, { paso: "anadir" }]]);
  });
});

describe("quitarProgenitorAction", () => {
  it("quita el vínculo y revalida, sin métrica", async () => {
    vi.mocked(quitarProgenitor).mockResolvedValue({ ok: true });

    expect(await quitarProgenitorAction("hijo", "madre")).toEqual({ ok: true });
    expect(quitarProgenitor).toHaveBeenCalledWith({ hijoId: "hijo", progenitorId: "madre" });
    expect(trackBusinessMetric).not.toHaveBeenCalled();
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });
});

describe("quitarProgenitorAction con rechazo", () => {
  it("cuenta que la ficha no está disponible y no revalida", async () => {
    vi.mocked(quitarProgenitor).mockResolvedValue({ ok: false, motivo: "ficha_no_disponible" });

    expect(await quitarProgenitorAction("hijo", "madre")).toEqual({ ok: false, motivo: "ficha_no_disponible" });
    expect(vi.mocked(trackBusinessMetric).mock.calls).toEqual([["arbol.ficha_no_disponible", 1, { paso: "quitar" }]]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("métricas de las acciones", () => {
  it("no llevan nombres, fechas ni identificadores de personas", async () => {
    vi.mocked(crearPersona).mockResolvedValue({ ok: true, id: "id-ana" });
    vi.mocked(editarPersona).mockResolvedValue({ ok: false, motivo: "datos_no_validos", errores: { nacimiento: "no_valida" } });
    vi.mocked(anadirProgenitor).mockResolvedValue({ ok: false, motivo: "ciclo" });
    vi.mocked(quitarProgenitor).mockResolvedValue({ ok: false, motivo: "ficha_no_disponible" });
    const datos = formulario({ nombre: "Ana", apellidos: "Robles", nacimiento: "1867", progenitorId: "id-luis" });

    await crearPersonaAction(datos);
    await editarPersonaAction("id-ana", datos);
    await anadirProgenitorAction("id-ana", datos);
    await quitarProgenitorAction("id-ana", "id-luis");

    expect(JSON.stringify(vi.mocked(trackBusinessMetric).mock.calls)).not.toMatch(/Ana|Robles|1867|id-/);
    expect(trackBusinessMetric).toHaveBeenCalledTimes(4);
  });
});

describe("métricas del rechazo por los 12 años", () => {
  it("no llevan los nombres del vínculo", async () => {
    const vinculo = { progenitor: { nombre: "Luis", apellidos: "Robles" }, hijo: { nombre: "Ana", apellidos: "Vega" } };
    vi.mocked(editarPersona).mockResolvedValue({ ok: false, motivo: "datos_no_validos", errores: {}, vinculo });

    await editarPersonaAction("p1", formulario({}));

    expect(JSON.stringify(vi.mocked(trackBusinessMetric).mock.calls)).not.toMatch(/Luis|Robles|Ana|Vega/);
    expect(trackBusinessMetric).toHaveBeenCalledTimes(1);
  });
});
