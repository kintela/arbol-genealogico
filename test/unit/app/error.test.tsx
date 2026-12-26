import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import RouteError from "@/app/error";
import { reportError } from "@/shared/observability/report";
import { renderWithProviders } from "../../utils/render";

vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn(), canAskFeedback: vi.fn(), askFeedback: vi.fn() }));

describe("error de una página", () => {
  it("reporta el error y deja reintentar", async () => {
    const reset = vi.fn();
    const error = new Error("fallo en la página");
    const { user } = renderWithProviders(<RouteError error={error} reset={reset} />);
    expect(reportError).toHaveBeenCalledWith(error);
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(reset).toHaveBeenCalledOnce();
  });
});
