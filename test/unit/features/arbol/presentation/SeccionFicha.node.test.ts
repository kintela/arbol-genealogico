import { io } from "next/cache";
import { describe, expect, it, vi } from "vitest";
import { verFicha } from "@/features/arbol/composition";
import { Ficha } from "@/features/arbol/presentation/Ficha";
import { FichaNoDisponible } from "@/features/arbol/presentation/FichaNoDisponible";
import { SeccionFicha } from "@/features/arbol/presentation/SeccionFicha";
import { trackBusinessMetric, trail } from "@/shared/observability/track";

vi.mock("next/cache", () => ({ io: vi.fn() }));
vi.mock("@/features/arbol/composition", () => ({ verFicha: vi.fn() }));
vi.mock("@/features/arbol/presentation/Ficha", () => ({ Ficha: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trail: vi.fn(), trackBusinessMetric: vi.fn() }));

const ANA = { id: "ana", nombre: "Ana", apellidos: "", nacimiento: null, defuncion: null };
const FICHA = { persona: ANA, progenitores: [], candidatos: [], puedeAnadirProgenitor: true };

describe("SeccionFicha", () => {
  it("deja el rastro antes de leer, monta la ficha y la cuenta sin atributos", async () => {
    const pasos: string[] = [];
    vi.mocked(io).mockImplementation(async () => void pasos.push("peticion"));
    vi.mocked(trail).mockImplementation(() => void pasos.push("rastro"));
    vi.mocked(verFicha).mockImplementation(async () => {
      pasos.push("lectura");
      return FICHA;
    });

    const seccion = await SeccionFicha({ id: "ana" });

    expect(pasos).toEqual(["peticion", "rastro", "lectura"]);
    expect(trail).toHaveBeenCalledWith("arbol", "Abrir ficha");
    expect(verFicha).toHaveBeenCalledWith("ana");
    expect(seccion.type).toBe(Ficha);
    expect(seccion.props).toEqual({ ficha: FICHA });
    expect(trackBusinessMetric).toHaveBeenCalledExactlyOnceWith("arbol.ficha_abierta", 1);
  });

  it("si la ficha no existe, lo dice y lo cuenta", async () => {
    vi.mocked(verFicha).mockResolvedValue(null);

    const seccion = await SeccionFicha({ id: "otra" });

    expect(seccion.type).toBe(FichaNoDisponible);
    expect(trackBusinessMetric).toHaveBeenCalledExactlyOnceWith("arbol.ficha_no_disponible", 1, { paso: "abrir" });
  });
});
