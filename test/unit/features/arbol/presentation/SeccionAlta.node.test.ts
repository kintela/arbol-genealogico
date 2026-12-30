import { describe, expect, it, vi } from "vitest";
import { listarPersonas } from "@/features/arbol/composition";
import { ArbolNoDisponible } from "@/features/arbol/presentation/ArbolNoDisponible";
import { FormularioPersona } from "@/features/arbol/presentation/FormularioPersona";
import { SoloConsulta } from "@/features/arbol/presentation/SoloConsulta";
import { SeccionAlta } from "@/features/arbol/presentation/SeccionAlta";
import { trail } from "@/shared/observability/track";
import { ARBOL } from "../application/datos";

vi.mock("next/cache", () => ({ io: vi.fn() }));
vi.mock("@/features/arbol/composition", () => ({ listarPersonas: vi.fn() }));
vi.mock("@/features/arbol/presentation/FormularioPersona", () => ({ FormularioPersona: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trail: vi.fn() }));

describe("SeccionAlta", () => {
  it("con acceso al árbol monta el formulario vacío", async () => {
    vi.mocked(listarPersonas).mockResolvedValue({ ok: true, nombre: "Familia Robles", rol: "editor", personas: [] });

    const seccion = await SeccionAlta({ arbolId: ARBOL });

    expect(listarPersonas).toHaveBeenCalledWith(ARBOL);
    expect(seccion.type).toBe(FormularioPersona);
    expect(seccion.props).toEqual({ arbolId: ARBOL });
    expect(trail).toHaveBeenCalledWith("arbol", "Abrir árbol");
  });

  it("en un árbol ajeno no ofrece el formulario (RF-26)", async () => {
    vi.mocked(listarPersonas).mockResolvedValue({ ok: false, motivo: "arbol_no_disponible" });

    expect((await SeccionAlta({ arbolId: ARBOL })).type).toBe(ArbolNoDisponible);
  });

  it("a un Lector no le ofrece el formulario, aunque llegue por la dirección (RF-24)", async () => {
    vi.mocked(listarPersonas).mockResolvedValue({ ok: true, nombre: "Familia Robles", rol: "lector", personas: [] });

    const seccion = await SeccionAlta({ arbolId: ARBOL });

    expect(seccion.type).toBe(SoloConsulta);
    expect(seccion.props).toEqual({ arbolId: ARBOL });
  });
});
