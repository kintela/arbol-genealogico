import * as Sentry from "@sentry/nextjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apartarCodigo } from "@/shared/utils/codigo-del-enlace";

vi.mock("@sentry/nextjs", () => ({
  init: vi.fn(),
  setTags: vi.fn(),
  replayIntegration: vi.fn(),
  feedbackIntegration: vi.fn(),
  captureRouterTransitionStart: vi.fn(),
}));
vi.mock("@/shared/utils/codigo-del-enlace", () => ({ apartarCodigo: vi.fn() }));

const arrancar = () => import("@/instrumentation-client");

beforeEach(() => vi.resetModules());

describe("al arrancar en el navegador (plan 002, P5)", () => {
  it("con el código en la dirección, lo aparta y no inicia Sentry en esa carga", async () => {
    vi.mocked(apartarCodigo).mockReturnValue(true);

    await arrancar();

    expect(apartarCodigo).toHaveBeenCalledWith(window);
    expect(Sentry.init).not.toHaveBeenCalled();
  });

  it("sin código, inicia Sentry", async () => {
    vi.mocked(apartarCodigo).mockReturnValue(false);

    await arrancar();

    expect(Sentry.init).toHaveBeenCalledOnce();
  });
});

describe("si el enlace se pega con la aplicación ya abierta", () => {
  it("lo aparta antes de que Sentry anote el cambio de dirección", async () => {
    vi.mocked(apartarCodigo).mockReturnValue(false);
    await arrancar();
    const historialDeSentry = vi.fn();
    window.addEventListener("popstate", historialDeSentry);

    vi.mocked(apartarCodigo).mockReturnValue(true);
    window.dispatchEvent(new PopStateEvent("popstate"));

    expect(historialDeSentry).not.toHaveBeenCalled();
    window.removeEventListener("popstate", historialDeSentry);
  });
});
