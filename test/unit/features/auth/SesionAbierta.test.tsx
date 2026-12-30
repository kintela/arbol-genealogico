import { screen } from "@testing-library/react";
import { io } from "next/cache";
import { describe, expect, it, vi } from "vitest";
import { SesionAbierta } from "@/features/auth/SesionAbierta";
import { leerSesion, type Sesion } from "@/lib/supabase/sesion";
import { renderWithProviders } from "../../../utils/render";

vi.mock("next/cache", () => ({ io: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/sesion", () => ({ leerSesion: vi.fn() }));
vi.mock("@/features/auth/actions", () => ({ cerrarSesionAction: vi.fn() }));

describe("lo que se ofrece según la sesión (RF-9)", () => {
  it.each<[Sesion, number]>([
    [{ estado: "abierta", usuarioId: "00000000-0000-4000-8000-000000000001" }, 1],
    // Si Auth no contesta, la sesión puede seguir abierta: se deja cerrarla.
    [{ estado: "desconocida", error: new Error("sin conexión") }, 1],
    [{ estado: "cerrada" }, 0],
  ])("con la sesión %j hay %i botón de cerrar", async (sesion, botones) => {
    vi.mocked(leerSesion).mockResolvedValue(sesion);

    renderWithProviders(<>{await SesionAbierta()}</>);

    expect(screen.queryAllByRole("button", { name: "Cerrar sesión" })).toHaveLength(botones);
  });
});

describe("en el prerenderizado", () => {
  it("espera a una petición antes de leer la sesión, que consulta el reloj", async () => {
    vi.mocked(io).mockReturnValue(new Promise(() => {}));

    void SesionAbierta();
    await Promise.resolve();

    expect(leerSesion).not.toHaveBeenCalled();
  });
});
