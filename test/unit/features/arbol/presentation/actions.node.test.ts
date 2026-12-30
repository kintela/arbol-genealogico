import { revalidatePath } from "next/cache";
import { describe, expect, it, vi } from "vitest";
import { anadirProgenitor, crearArbol, crearPersona, editarPersona, quitarProgenitor, renombrarArbol } from "@/features/arbol/composition";
import { anadirProgenitorAction, crearArbolAction, crearPersonaAction, editarPersonaAction, quitarProgenitorAction, renombrarArbolAction } from "@/features/arbol/presentation/actions";
import { leerArbolId } from "@/features/arbol/domain/arbol-id";
import { trackBusinessMetric } from "@/shared/observability/track";
import { idDe } from "../../../../utils/persona-id";
import { ARBOL } from "../application/datos";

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
    vi.mocked(crearPersona).mockResolvedValue({ ok: true, id: idDe("p1"), primera: true });

    const resultado = await crearPersonaAction(ARBOL, formulario({ nombre: "Ana", nacimiento: "1867" }));

    expect(resultado).toEqual({ ok: true, id: idDe("p1"), primera: true });
    expect(crearPersona).toHaveBeenCalledWith(ARBOL, { nombre: "Ana", apellidos: "", nacimiento: "1867", defuncion: "" });
    expect(trackBusinessMetric).toHaveBeenCalledWith("arbol.ficha_guardada", 1, { operacion: "crear", primera: "si" });
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });
});

describe("crearPersonaAction en un árbol con fichas", () => {
  it("cuenta que no es la primera", async () => {
    vi.mocked(crearPersona).mockResolvedValue({ ok: true, id: idDe("p2"), primera: false });

    await crearPersonaAction(ARBOL, formulario({ nombre: "Ana" }));

    expect(trackBusinessMetric).toHaveBeenCalledWith("arbol.ficha_guardada", 1, { operacion: "crear", primera: "no" });
  });
});

describe("crearPersonaAction con rechazo", () => {
  it("cuenta un motivo por campo con error y no revalida", async () => {
    const rechazo = { ok: false, motivo: "datos_no_validos", errores: { nombre: "obligatorio", nacimiento: "no_valida" } } as const;
    vi.mocked(crearPersona).mockResolvedValue(rechazo);

    expect(await crearPersonaAction(ARBOL, formulario({}))).toEqual(rechazo);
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

    await crearPersonaAction(ARBOL, formulario({ nombre: "Ana" }));

    expect(vi.mocked(trackBusinessMetric).mock.calls).toEqual([["arbol.rechazo", 1, { motivo: "limite_de_fichas" }]]);
  });
});

describe("editarPersonaAction", () => {
  it("guarda sobre la ficha indicada, cuenta la edición y revalida", async () => {
    vi.mocked(editarPersona).mockResolvedValue({ ok: true });

    expect(await editarPersonaAction(ARBOL, idDe("p1"), formulario({ nombre: "Anna" }))).toEqual({ ok: true });
    expect(editarPersona).toHaveBeenCalledWith(ARBOL, idDe("p1"), { nombre: "Anna", apellidos: "", nacimiento: "", defuncion: "" });
    expect(trackBusinessMetric).toHaveBeenCalledWith("arbol.ficha_guardada", 1, { operacion: "editar" });
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });
});

describe("editarPersonaAction con rechazo", () => {
  it("cuenta los errores de los campos y no revalida", async () => {
    vi.mocked(editarPersona).mockResolvedValue({ ok: false, motivo: "datos_no_validos", errores: { defuncion: "futura" } });

    await editarPersonaAction(ARBOL, idDe("p1"), formulario({}));

    expect(vi.mocked(trackBusinessMetric).mock.calls).toEqual([["arbol.rechazo", 1, { motivo: "defuncion.futura" }]]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("cuenta los 12 años junto a los demás errores (RF-35)", async () => {
    const vinculo = { progenitor: { nombre: "Luis", apellidos: "Robles" }, hijo: { nombre: "Ana", apellidos: "Vega" } };
    const rechazo = { ok: false, motivo: "datos_no_validos", errores: { nombre: "obligatorio" }, vinculo } as const;
    vi.mocked(editarPersona).mockResolvedValue(rechazo);

    expect(await editarPersonaAction(ARBOL, idDe("p1"), formulario({}))).toEqual(rechazo);
    expect(vi.mocked(trackBusinessMetric).mock.calls).toEqual([
      ["arbol.rechazo", 1, { motivo: "nombre.obligatorio" }],
      ["arbol.rechazo", 1, { motivo: "nacimiento.edad_minima" }],
    ]);
  });

  it("cuenta que la ficha no está disponible al guardar", async () => {
    vi.mocked(editarPersona).mockResolvedValue({ ok: false, motivo: "ficha_no_disponible" });

    expect(await editarPersonaAction(ARBOL, idDe("p1"), formulario({}))).toEqual({ ok: false, motivo: "ficha_no_disponible" });
    expect(vi.mocked(trackBusinessMetric).mock.calls).toEqual([["arbol.ficha_no_disponible", 1, { paso: "guardar" }]]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("acciones con un id mal formado", () => {
  it("lo pasan como null, que es «no disponible» (RF-42)", async () => {
    vi.mocked(editarPersona).mockResolvedValue({ ok: false, motivo: "ficha_no_disponible" });
    vi.mocked(anadirProgenitor).mockResolvedValue({ ok: false, motivo: "ficha_no_disponible" });
    vi.mocked(quitarProgenitor).mockResolvedValue({ ok: false, motivo: "ficha_no_disponible" });

    await editarPersonaAction(ARBOL, "no-es-un-id", formulario({}));
    await anadirProgenitorAction(ARBOL, "no-es-un-id", formulario({ progenitorId: "tampoco" }));
    await quitarProgenitorAction(ARBOL, "no-es-un-id", "tampoco");

    expect(editarPersona).toHaveBeenCalledWith(ARBOL, null, expect.anything());
    expect(anadirProgenitor).toHaveBeenCalledWith(ARBOL, { hijoId: null, progenitorId: null });
    expect(quitarProgenitor).toHaveBeenCalledWith(ARBOL, { hijoId: null, progenitorId: null });
  });
});

describe("editarPersonaAction con un id que no es texto", () => {
  it("lo trata como mal formado", async () => {
    vi.mocked(editarPersona).mockResolvedValue({ ok: false, motivo: "ficha_no_disponible" });

    await editarPersonaAction(ARBOL, { id: idDe("p1") } as unknown as string, formulario({}));

    expect(editarPersona).toHaveBeenCalledWith(ARBOL, null, expect.anything());
  });
});

describe("anadirProgenitorAction", () => {
  it("vincula al progenitor elegido, lo cuenta y revalida", async () => {
    vi.mocked(anadirProgenitor).mockResolvedValue({ ok: true });

    expect(await anadirProgenitorAction(ARBOL, idDe("hijo"), formulario({ progenitorId: idDe("madre") }))).toEqual({ ok: true });
    expect(anadirProgenitor).toHaveBeenCalledWith(ARBOL, { hijoId: idDe("hijo"), progenitorId: idDe("madre") });
    expect(vi.mocked(trackBusinessMetric).mock.calls).toEqual([["arbol.progenitor_anadido"]]);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });
});

describe("anadirProgenitorAction con rechazo", () => {
  it.each(["uno_mismo", "vinculo_repetido", "maximo_progenitores", "ciclo", "edad_minima"] as const)("cuenta el motivo %s y no revalida", async (motivo) => {
    vi.mocked(anadirProgenitor).mockResolvedValue({ ok: false, motivo });

    expect(await anadirProgenitorAction(ARBOL, idDe("hijo"), formulario({ progenitorId: idDe("madre") }))).toEqual({ ok: false, motivo });
    expect(vi.mocked(trackBusinessMetric).mock.calls).toEqual([["arbol.rechazo", 1, { motivo }]]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("anadirProgenitorAction cuando falta una ficha", () => {
  it.each(["ficha_no_disponible", "progenitor_no_disponible"] as const)("cuenta %s en el paso de añadir", async (motivo) => {
    vi.mocked(anadirProgenitor).mockResolvedValue({ ok: false, motivo });

    await anadirProgenitorAction(ARBOL, idDe("hijo"), formulario({ progenitorId: idDe("madre") }));

    expect(vi.mocked(trackBusinessMetric).mock.calls).toEqual([["arbol.ficha_no_disponible", 1, { paso: "anadir" }]]);
  });
});

describe("quitarProgenitorAction", () => {
  it("quita el vínculo y revalida, sin métrica", async () => {
    vi.mocked(quitarProgenitor).mockResolvedValue({ ok: true });

    expect(await quitarProgenitorAction(ARBOL, idDe("hijo"), idDe("madre"))).toEqual({ ok: true });
    expect(quitarProgenitor).toHaveBeenCalledWith(ARBOL, { hijoId: idDe("hijo"), progenitorId: idDe("madre") });
    expect(trackBusinessMetric).not.toHaveBeenCalled();
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });
});

describe("quitarProgenitorAction con rechazo", () => {
  it("cuenta que la ficha no está disponible y no revalida", async () => {
    vi.mocked(quitarProgenitor).mockResolvedValue({ ok: false, motivo: "ficha_no_disponible" });

    expect(await quitarProgenitorAction(ARBOL, idDe("hijo"), idDe("madre"))).toEqual({ ok: false, motivo: "ficha_no_disponible" });
    expect(vi.mocked(trackBusinessMetric).mock.calls).toEqual([["arbol.ficha_no_disponible", 1, { paso: "quitar" }]]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("métricas de las acciones", () => {
  it("no llevan nombres, fechas ni identificadores de personas", async () => {
    vi.mocked(crearPersona).mockResolvedValue({ ok: true, id: idDe("id-ana"), primera: false });
    vi.mocked(editarPersona).mockResolvedValue({ ok: false, motivo: "datos_no_validos", errores: { nacimiento: "no_valida" } });
    vi.mocked(anadirProgenitor).mockResolvedValue({ ok: false, motivo: "ciclo" });
    vi.mocked(quitarProgenitor).mockResolvedValue({ ok: false, motivo: "ficha_no_disponible" });
    const datos = formulario({ nombre: "Ana", apellidos: "Robles", nacimiento: "1867", progenitorId: idDe("id-luis") });

    await crearPersonaAction(ARBOL, datos);
    await editarPersonaAction(ARBOL, idDe("id-ana"), datos);
    await anadirProgenitorAction(ARBOL, idDe("id-ana"), datos);
    await quitarProgenitorAction(ARBOL, idDe("id-ana"), idDe("id-luis"));

    expect(JSON.stringify(vi.mocked(trackBusinessMetric).mock.calls)).not.toMatch(new RegExp(`Ana|Robles|1867|${idDe("id-ana")}|${idDe("id-luis")}`));
    expect(trackBusinessMetric).toHaveBeenCalledTimes(4);
  });
});

describe("métricas del rechazo por los 12 años", () => {
  it("no llevan los nombres del vínculo", async () => {
    const vinculo = { progenitor: { nombre: "Luis", apellidos: "Robles" }, hijo: { nombre: "Ana", apellidos: "Vega" } };
    vi.mocked(editarPersona).mockResolvedValue({ ok: false, motivo: "datos_no_validos", errores: {}, vinculo });

    await editarPersonaAction(ARBOL, idDe("p1"), formulario({}));

    expect(JSON.stringify(vi.mocked(trackBusinessMetric).mock.calls)).not.toMatch(/Luis|Robles|Ana|Vega/);
    expect(trackBusinessMetric).toHaveBeenCalledTimes(1);
  });
});

describe("crearArbolAction", () => {
  it("pasa el nombre tal como llega, cuenta el árbol sin datos personales y refresca «Mis árboles»", async () => {
    const resultado = { ok: true, id: leerArbolId("00000000-0000-4000-8000-000000000009")! } as const;
    vi.mocked(crearArbol).mockResolvedValue(resultado);

    expect(await crearArbolAction(formulario({ nombre: " Familia Mar " }))).toEqual(resultado);

    expect(crearArbol).toHaveBeenCalledWith(" Familia Mar ");
    expect(vi.mocked(trackBusinessMetric).mock.calls).toEqual([["arbol.creado"]]);
    expect(revalidatePath).toHaveBeenCalledWith("/arboles");
  });
});

describe("crearArbolAction con rechazo", () => {
  it.each([
    [{ ok: false, motivo: "datos_no_validos", errores: { nombre: "obligatorio" } } as const, [["arbol.rechazo", 1, { motivo: "nombre.obligatorio" }]]],
    [{ ok: false, motivo: "limite_de_arboles", limite: 1 } as const, [["arbol.rechazo", 1, { motivo: "limite_de_arboles" }]]],
    [{ ok: false, motivo: "sin_sesion" } as const, []],
  ])("cuenta el motivo de las reglas, no la falta de sesión, y no revalida (%o)", async (rechazo, metricas) => {
    vi.mocked(crearArbol).mockResolvedValue(rechazo);

    expect(await crearArbolAction(formulario({}))).toEqual(rechazo);

    expect(vi.mocked(trackBusinessMetric).mock.calls).toEqual(metricas);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("respuestas de acceso (RF-24, RF-27, RF-48)", () => {
  it.each(["sin_sesion", "arbol_no_disponible", "sin_permiso"] as const)("%s no se cuenta como rechazo ni como ficha perdida", async (motivo) => {
    const rechazo = { ok: false, motivo } as const;
    vi.mocked(crearPersona).mockResolvedValue(rechazo);
    vi.mocked(editarPersona).mockResolvedValue(rechazo);
    vi.mocked(anadirProgenitor).mockResolvedValue(rechazo);
    vi.mocked(quitarProgenitor).mockResolvedValue(rechazo);

    await crearPersonaAction(ARBOL, formulario({}));
    await editarPersonaAction(ARBOL, idDe("p1"), formulario({}));
    await anadirProgenitorAction(ARBOL, idDe("p1"), formulario({}));
    await quitarProgenitorAction(ARBOL, idDe("p1"), idDe("p2"));

    expect(trackBusinessMetric).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("renombrarArbolAction (RF-38)", () => {
  it("pasa el nombre tal como llega y refresca la aplicación, sin métrica", async () => {
    vi.mocked(renombrarArbol).mockResolvedValue({ ok: true });

    expect(await renombrarArbolAction(ARBOL, formulario({ nombre: " Familia Mar " }))).toEqual({ ok: true });

    expect(renombrarArbol).toHaveBeenCalledWith(ARBOL, " Familia Mar ");
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
    expect(trackBusinessMetric).not.toHaveBeenCalled();
  });
});

describe("renombrarArbolAction con rechazo", () => {
  it.each([
    [{ ok: false, motivo: "datos_no_validos", errores: { nombre: "obligatorio" } } as const, [["arbol.rechazo", 1, { motivo: "nombre.obligatorio" }]]],
    [{ ok: false, motivo: "sin_permiso" } as const, []],
    [{ ok: false, motivo: "sin_sesion" } as const, []],
  ])("cuenta solo el dato no válido y no revalida (%o)", async (rechazo, metricas) => {
    vi.mocked(renombrarArbol).mockResolvedValue(rechazo);

    expect(await renombrarArbolAction("no-es-un-id", formulario({}))).toEqual(rechazo);

    expect(renombrarArbol).toHaveBeenCalledWith(null, "");
    expect(vi.mocked(trackBusinessMetric).mock.calls).toEqual(metricas);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
