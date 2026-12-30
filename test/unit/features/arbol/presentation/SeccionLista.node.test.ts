import { io } from "next/cache";
import { redirect } from "next/navigation";
import { describe, expect, it, vi } from "vitest";
import { listarPersonas } from "@/features/arbol/composition";
import { ListaPersonas } from "@/features/arbol/presentation/ListaPersonas";
import { ArbolNoDisponible } from "@/features/arbol/presentation/ArbolNoDisponible";
import { SeccionLista } from "@/features/arbol/presentation/SeccionLista";
import { trackFeatureUsed, trail } from "@/shared/observability/track";
import { idDe } from "../../../../utils/persona-id";
import { ARBOL } from "../application/datos";

vi.mock("next/navigation", () => ({ redirect: vi.fn(() => { throw new Error("redireccion"); }) }));
vi.mock("next/cache", () => ({ io: vi.fn() }));
vi.mock("@/features/arbol/composition", () => ({ listarPersonas: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trackFeatureUsed: vi.fn(), trail: vi.fn() }));

const ANA = { id: idDe("ana"), nombre: "Ana", apellidos: "", nacimiento: null, defuncion: null };

describe("SeccionLista", () => {
  it("deja el rastro antes de leer, cuenta la visita y pinta lo leído", async () => {
    const pasos: string[] = [];
    vi.mocked(io).mockImplementation(async () => void pasos.push("peticion"));
    vi.mocked(trail).mockImplementation(() => void pasos.push("rastro"));
    vi.mocked(listarPersonas).mockImplementation(async () => {
      pasos.push("lectura");
      return { ok: true, nombre: "Familia Robles", rol: "propietario", personas: [ANA] };
    });

    const seccion = await SeccionLista({ arbolId: ARBOL });

    expect(pasos).toEqual(["peticion", "rastro", "lectura"]);
    expect(trail).toHaveBeenCalledWith("arbol", "Abrir árbol");
    expect(trackFeatureUsed).toHaveBeenCalledWith("arbol", { pantalla: "lista" });
    expect(seccion.type).toBe(ListaPersonas);
    expect(seccion.props).toEqual({ arbolId: ARBOL, nombre: "Familia Robles", personas: [ANA], puedeEditar: true, puedeRenombrar: true });
    expect(listarPersonas).toHaveBeenCalledWith(ARBOL);
  });

  it("si la lectura falla no cuenta la visita", async () => {
    vi.mocked(listarPersonas).mockRejectedValue(new Error("sin lectura"));
    await expect(SeccionLista({ arbolId: ARBOL })).rejects.toThrow("sin lectura");
    expect(trackFeatureUsed).not.toHaveBeenCalled();
  });
});

describe("SeccionLista sin acceso", () => {
  it("un árbol ajeno o con un id mal formado no está disponible y no cuenta la visita (RF-26)", async () => {
    vi.mocked(listarPersonas).mockResolvedValue({ ok: false, motivo: "arbol_no_disponible" });

    const seccion = await SeccionLista({ arbolId: "no-es-un-id" });

    expect(listarPersonas).toHaveBeenCalledWith(null);
    expect(seccion.type).toBe(ArbolNoDisponible);
    expect(trackFeatureUsed).not.toHaveBeenCalled();
  });

  it("sin sesión manda a entrar, para volver al árbol (RF-11)", async () => {
    vi.mocked(listarPersonas).mockResolvedValue({ ok: false, motivo: "sin_sesion" });

    await expect(SeccionLista({ arbolId: ARBOL })).rejects.toThrow("redireccion");

    const pantalla = `/arboles/${ARBOL}`;
    expect(redirect).toHaveBeenCalledWith(`/entrar?volver=${encodeURIComponent(pantalla)}`);
  });
});

describe("SeccionLista según el rol", () => {
  it.each([
    ["propietario", true, true],
    ["editor", true, false],
    ["lector", false, false],
    [null, false, false],
  ] as const)("un %s: puede editar %s y renombrar %s (RF-23, RF-39)", async (rol, puedeEditar, puedeRenombrar) => {
    vi.mocked(listarPersonas).mockResolvedValue({ ok: true, nombre: "Familia Robles", rol, personas: [] });

    expect((await SeccionLista({ arbolId: ARBOL })).props).toMatchObject({ puedeEditar, puedeRenombrar });
  });
});
