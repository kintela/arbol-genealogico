import { beforeEach, describe, expect, it, vi } from "vitest";
import { FeatureBoundary } from "@/shared/components/FeatureBoundary";
import { reportError } from "@/shared/observability/report";
import { estaSaliendo } from "@/shared/utils/salida";
import { renderWithProviders } from "../../../utils/render";

vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn(), canAskFeedback: vi.fn(), askFeedback: vi.fn() }));
vi.mock("@/shared/utils/salida", () => ({ estaSaliendo: vi.fn() }));

function Roto({ error }: { error: Error }): never {
  throw error;
}

const pintar = (error: Error) =>
  renderWithProviders(<FeatureBoundary feature="auth"><Roto error={error} /></FeatureBoundary>);

describe("FeatureBoundary al salir de la página", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {}); // React registra el error capturado
  });

  it("no reporta la descarga que el navegador corta al salir", () => {
    vi.mocked(estaSaliendo).mockReturnValue(true);
    pintar(new TypeError("Load failed"));
    expect(reportError).not.toHaveBeenCalled();
  });

  it.each([
    ["un fallo que no es de red, al salir", true, new Error("Fallo al pintar")],
    ["un fallo de red sin salir", false, new TypeError("Load failed")],
  ])("sí reporta %s", (_caso, saliendo, error) => {
    vi.mocked(estaSaliendo).mockReturnValue(saliendo);
    pintar(error);
    expect(reportError).toHaveBeenCalledOnce();
  });
});
