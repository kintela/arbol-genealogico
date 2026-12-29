import { io } from "next/cache";
import { describe, expect, it, vi } from "vitest";
import { listarPersonas } from "@/features/arbol/composition";
import { ListaPersonas } from "@/features/arbol/presentation/ListaPersonas";
import { SeccionLista } from "@/features/arbol/presentation/SeccionLista";
import { trackFeatureUsed, trail } from "@/shared/observability/track";

vi.mock("next/cache", () => ({ io: vi.fn() }));
vi.mock("@/features/arbol/composition", () => ({ listarPersonas: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trackFeatureUsed: vi.fn(), trail: vi.fn() }));

const ANA = { id: "ana", nombre: "Ana", apellidos: "", nacimiento: null, defuncion: null };

describe("SeccionLista", () => {
  it("deja el rastro antes de leer, cuenta la visita y pinta lo leído", async () => {
    const pasos: string[] = [];
    vi.mocked(io).mockImplementation(async () => void pasos.push("peticion"));
    vi.mocked(trail).mockImplementation(() => void pasos.push("rastro"));
    vi.mocked(listarPersonas).mockImplementation(async () => {
      pasos.push("lectura");
      return [ANA];
    });

    const seccion = await SeccionLista();

    expect(pasos).toEqual(["peticion", "rastro", "lectura"]);
    expect(trail).toHaveBeenCalledWith("arbol", "Abrir lista");
    expect(trackFeatureUsed).toHaveBeenCalledWith("arbol", { pantalla: "lista" });
    expect(seccion.type).toBe(ListaPersonas);
    expect(seccion.props).toEqual({ personas: [ANA] });
  });

  it("si la lectura falla no cuenta la visita", async () => {
    vi.mocked(listarPersonas).mockRejectedValue(new Error("sin lectura"));
    await expect(SeccionLista()).rejects.toThrow("sin lectura");
    expect(trackFeatureUsed).not.toHaveBeenCalled();
  });
});
