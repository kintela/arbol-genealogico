import { io } from "next/cache";
import { redirect } from "next/navigation";
import { describe, expect, it, vi } from "vitest";
import { verFicha } from "@/features/arbol/composition";
import { FichaNoDisponible } from "@/features/arbol/presentation/FichaNoDisponible";
import { FormularioPersona } from "@/features/arbol/presentation/FormularioPersona";
import { ArbolNoDisponible } from "@/features/arbol/presentation/ArbolNoDisponible";
import { SoloConsulta } from "@/features/arbol/presentation/SoloConsulta";
import { SeccionEdicion } from "@/features/arbol/presentation/SeccionEdicion";
import { trackBusinessMetric, trail } from "@/shared/observability/track";
import { idDe } from "../../../../utils/persona-id";
import { ARBOL } from "../application/datos";

vi.mock("next/navigation", () => ({ redirect: vi.fn(() => { throw new Error("redireccion"); }) }));
vi.mock("next/cache", () => ({ io: vi.fn() }));
vi.mock("@/features/arbol/composition", () => ({ verFicha: vi.fn() }));
vi.mock("@/features/arbol/presentation/FormularioPersona", () => ({ FormularioPersona: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trail: vi.fn(), trackBusinessMetric: vi.fn() }));

const ANA = { id: idDe("ana"), nombre: "Ana", apellidos: "", nacimiento: null, defuncion: null };
const FICHA = { persona: ANA, progenitores: [], candidatos: [], puedeAnadirProgenitor: true };

describe("SeccionEdicion", () => {
  it("deja el rastro antes de leer y monta el formulario con la persona", async () => {
    const pasos: string[] = [];
    vi.mocked(io).mockImplementation(async () => void pasos.push("peticion"));
    vi.mocked(trail).mockImplementation(() => void pasos.push("rastro"));
    vi.mocked(verFicha).mockImplementation(async () => {
      pasos.push("lectura");
      return { ok: true, rol: "editor", ficha: FICHA };
    });

    const seccion = await SeccionEdicion({ arbolId: ARBOL, id: idDe("ana") });

    expect(pasos).toEqual(["peticion", "rastro", "lectura"]);
    expect(trail).toHaveBeenCalledWith("arbol", "Abrir ficha");
    expect(verFicha).toHaveBeenCalledWith(ARBOL, idDe("ana"));
    expect(seccion.type).toBe(FormularioPersona);
    expect(seccion.props).toEqual({ arbolId: ARBOL, persona: ANA });
  });

  it("si la ficha no existe, lo dice y lo cuenta", async () => {
    vi.mocked(verFicha).mockResolvedValue({ ok: true, rol: "editor", ficha: null });

    const seccion = await SeccionEdicion({ arbolId: ARBOL, id: idDe("otra") });

    expect(seccion.type).toBe(FichaNoDisponible);
    expect(trackBusinessMetric).toHaveBeenCalledWith("arbol.ficha_no_disponible", 1, { paso: "abrir" });
  });
});

describe("SeccionEdicion sin acceso", () => {
  const abrir = () => SeccionEdicion({ arbolId: ARBOL, id: idDe("ana") });

  it("un árbol ajeno o inexistente se responde igual, sin contar la ficha (RF-26)", async () => {
    vi.mocked(verFicha).mockResolvedValue({ ok: false, motivo: "arbol_no_disponible" });

    const seccion = await abrir();

    expect(seccion.type).toBe(ArbolNoDisponible);
    expect(seccion.props).toEqual({});
    expect(trackBusinessMetric).not.toHaveBeenCalled();
  });

  it("sin sesión manda a entrar, para volver a la misma pantalla (RF-11)", async () => {
    vi.mocked(verFicha).mockResolvedValue({ ok: false, motivo: "sin_sesion" });

    await expect(abrir()).rejects.toThrow("redireccion");

    const pantalla = `/arboles/${ARBOL}/personas/${idDe("ana")}/editar`;
    expect(redirect).toHaveBeenCalledWith(`/entrar?volver=${encodeURIComponent(pantalla)}`);
  });
});

describe("SeccionEdicion para un Lector (RF-24)", () => {
  it.each([
    ["una ficha que existe", FICHA],
    ["una que no existe: el rol va antes (RF-42)", null],
  ])("no monta el formulario de %s", async (_caso, ficha) => {
    vi.mocked(verFicha).mockResolvedValue({ ok: true, rol: "lector", ficha });

    const seccion = await SeccionEdicion({ arbolId: ARBOL, id: idDe("ana") });

    expect(seccion.type).toBe(SoloConsulta);
    expect(seccion.props).toEqual({ arbolId: ARBOL });
  });
});
