import { io } from "next/cache";
import { redirect } from "next/navigation";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { verFicha } from "@/features/arbol/composition";
import { Ficha } from "@/features/arbol/presentation/Ficha";
import { FichaNoDisponible } from "@/features/arbol/presentation/FichaNoDisponible";
import { ArbolNoDisponible } from "@/features/arbol/presentation/ArbolNoDisponible";
import { SeccionFicha } from "@/features/arbol/presentation/SeccionFicha";
import { SeccionParejas } from "@/features/arbol/presentation/SeccionParejas";
import { trackBusinessMetric, trail } from "@/shared/observability/track";
import { idDe } from "../../../../utils/persona-id";
import { ARBOL } from "../application/datos";

vi.mock("next/navigation", () => ({ redirect: vi.fn(() => { throw new Error("redireccion"); }) }));
vi.mock("next/cache", () => ({ io: vi.fn() }));
vi.mock("@/features/arbol/composition", () => ({ verFicha: vi.fn() }));
vi.mock("@/features/arbol/presentation/Ficha", () => ({ Ficha: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trail: vi.fn(), trackBusinessMetric: vi.fn() }));

const ANA = { id: idDe("ana"), nombre: "Ana", apellidos: "", nacimiento: null, defuncion: null };
const FICHA = { persona: ANA, progenitores: [], candidatos: [], puedeAnadirProgenitor: true };

describe("SeccionFicha", () => {
  it("deja el rastro antes de leer, monta la ficha y la cuenta sin atributos", async () => {
    const pasos: string[] = [];
    vi.mocked(io).mockImplementation(async () => void pasos.push("peticion"));
    vi.mocked(trail).mockImplementation(() => void pasos.push("rastro"));
    vi.mocked(verFicha).mockImplementation(async () => {
      pasos.push("lectura");
      return { ok: true, rol: "editor", ficha: FICHA };
    });

    const seccion = await SeccionFicha({ arbolId: ARBOL, id: idDe("ana") });

    expect(pasos).toEqual(["peticion", "rastro", "lectura"]);
    expect(trail).toHaveBeenCalledWith("arbol", "Abrir ficha");
    expect(verFicha).toHaveBeenCalledWith(ARBOL, idDe("ana"));
    expect(seccion.type).toBe(Ficha);
    expect(seccion.props).toMatchObject({ arbolId: ARBOL, ficha: FICHA, puedeEditar: true });
    const { parejas } = seccion.props as { parejas: ReactElement };
    expect(parejas.type).toBe(SeccionParejas);
    expect(parejas.props).toEqual({ arbolId: ARBOL, id: idDe("ana") });
    expect(trackBusinessMetric).toHaveBeenCalledExactlyOnceWith("arbol.ficha_abierta", 1);
  });

  it("si la ficha no existe, lo dice y lo cuenta", async () => {
    vi.mocked(verFicha).mockResolvedValue({ ok: true, rol: "editor", ficha: null });

    const seccion = await SeccionFicha({ arbolId: ARBOL, id: idDe("otra") });

    expect(seccion.type).toBe(FichaNoDisponible);
    expect(seccion.props).toEqual({ arbolId: ARBOL });
    expect(trackBusinessMetric).toHaveBeenCalledExactlyOnceWith("arbol.ficha_no_disponible", 1, { paso: "abrir" });
  });
});

describe("SeccionFicha sin acceso", () => {
  const abrir = () => SeccionFicha({ arbolId: ARBOL, id: idDe("ana") });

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

    const pantalla = `/arboles/${ARBOL}/personas/${idDe("ana")}`;
    expect(redirect).toHaveBeenCalledWith(`/entrar?volver=${encodeURIComponent(pantalla)}`);
  });
});

describe("SeccionFicha para un Lector", () => {
  it("la monta sin permiso de edición (RF-23)", async () => {
    vi.mocked(verFicha).mockResolvedValue({ ok: true, rol: "lector", ficha: FICHA });

    expect((await SeccionFicha({ arbolId: ARBOL, id: idDe("ana") })).props).toMatchObject({ puedeEditar: false });
  });
});
