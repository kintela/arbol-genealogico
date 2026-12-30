import { redirect } from "next/navigation";
import { io } from "next/cache";
import { describe, expect, it, vi } from "vitest";
import { listarArboles } from "@/features/arbol/composition";
import { MisArboles } from "@/features/arbol/presentation/MisArboles";
import { SeccionMisArboles } from "@/features/arbol/presentation/SeccionMisArboles";
import { trail } from "@/shared/observability/track";

vi.mock("next/cache", () => ({ io: vi.fn() }));
vi.mock("@/features/arbol/composition", () => ({ listarArboles: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trail: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn(() => { throw new Error("redireccion"); }) }));

describe("SeccionMisArboles", () => {
  it("deja el rastro de la petición antes de leer, y pinta lo leído", async () => {
    const pasos: string[] = [];
    vi.mocked(io).mockImplementation(async () => void pasos.push("peticion"));
    vi.mocked(trail).mockImplementation(() => void pasos.push("rastro"));
    vi.mocked(listarArboles).mockImplementation(async () => {
      pasos.push("lectura");
      return { ok: true, arboles: [], puedeCrear: true };
    });

    const seccion = await SeccionMisArboles();
    expect(pasos).toEqual(["peticion", "rastro", "lectura"]);

    expect(seccion.type).toBe(MisArboles);
    expect(seccion.props).toEqual({ arboles: [], puedeCrear: true });
    expect(trail).toHaveBeenCalledWith("arbol", "Abrir «Mis árboles»");
  });
});

describe("SeccionMisArboles sin sesión (RF-11)", () => {
  it("no pinta datos: manda a entrar, para volver a «Mis árboles»", async () => {
    vi.mocked(listarArboles).mockResolvedValue({ ok: false, motivo: "sin_sesion" });

    await expect(SeccionMisArboles()).rejects.toThrow("redireccion");

    expect(redirect).toHaveBeenCalledWith("/entrar?volver=%2Farboles");
  });
});
