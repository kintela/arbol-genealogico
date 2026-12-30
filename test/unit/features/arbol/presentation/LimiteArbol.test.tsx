import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LimiteArbol } from "@/features/arbol/presentation/LimiteArbol";
import { reportError } from "@/shared/observability/report";
import { renderWithProviders } from "../../../../utils/render";

const refresh = vi.fn();
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh }),
}));
vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn(), canAskFeedback: vi.fn(), askFeedback: vi.fn() }));

let falla = true;
function Lista() {
  if (falla) throw new Error("fallo al leer");
  return <p>Lista cargada</p>;
}

describe("LimiteArbol", () => {
  beforeEach(() => {
    falla = true;
    vi.spyOn(console, "error").mockImplementation(() => {}); // React registra el error capturado
  });

  it("muestra el error de la sección y «Reintentar» vuelve a pedir los datos", async () => {
    refresh.mockImplementation(() => {
      falla = false;
    });
    const { user } = renderWithProviders(
      <>
        <h1>Árbol</h1>
        <LimiteArbol><Lista /></LimiteArbol>
      </>,
    );
    expect(screen.getByRole("heading", { name: "Árbol" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Algo ha fallado en esta sección");
    expect(reportError).toHaveBeenCalledWith(expect.any(Error), expect.objectContaining({ feature: "arbol" }));
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(refresh).toHaveBeenCalledOnce();
    expect(screen.getByText("Lista cargada")).toBeInTheDocument();
  });
});
