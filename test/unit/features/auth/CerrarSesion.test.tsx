import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cerrarSesionAction } from "@/features/auth/actions";
import { CerrarSesion } from "@/features/auth/CerrarSesion";
import { trail } from "@/shared/observability/track";
import { renderWithProviders } from "../../../utils/render";

vi.mock("@/features/auth/actions", () => ({ cerrarSesionAction: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trail: vi.fn() }));
vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn() }));

const cerrar = () => screen.getByRole("button", { name: "Cerrar sesión" });

let assign: ReturnType<typeof vi.fn>;

beforeEach(() => {
  assign = vi.fn();
  vi.stubGlobal("location", { assign });
  vi.mocked(cerrarSesionAction).mockResolvedValue({ ok: true, destino: "/entrar" });
});

describe("cerrar la sesión (RF-10)", () => {
  it("carga de nuevo la aplicación en el inicio de sesión", async () => {
    const { user } = renderWithProviders(<CerrarSesion />);

    await user.click(cerrar());

    expect(assign).toHaveBeenCalledWith("/entrar");
    expect(trail).toHaveBeenCalledWith("auth", "Cerrar sesión");
  });
});

describe("si no se puede confirmar el cierre (RF-51)", () => {
  it.each([
    ["Auth no responde", () => vi.mocked(cerrarSesionAction).mockResolvedValueOnce({ ok: false })],
    ["la petición no llega al servidor", () => vi.mocked(cerrarSesionAction).mockRejectedValueOnce(new TypeError("Failed to fetch"))],
  ])("%s: avisa de que puede seguir abierta y deja reintentar", async (_caso, preparar) => {
    preparar();
    const { user } = renderWithProviders(<CerrarSesion />);

    await user.click(cerrar());

    expect(screen.getByRole("alert")).toHaveTextContent("puede que siga abierta");
    expect(assign).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(assign).toHaveBeenCalledWith("/entrar");
  });
});

describe("mientras se cierra (RF-34)", () => {
  it("dos pulsaciones envían una sola vez y dicen que está en curso", async () => {
    vi.mocked(cerrarSesionAction).mockReturnValue(new Promise(() => {}));
    const { user } = renderWithProviders(<CerrarSesion />);

    await user.dblClick(cerrar());

    expect(cerrarSesionAction).toHaveBeenCalledOnce();
    expect(cerrar()).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("Cerrando la sesión…")).toBeInTheDocument();
  });
});
