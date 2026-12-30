import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useEnvio } from "@/shared/hooks/useEnvio";
import { reportError } from "@/shared/observability/report";

vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn() }));

describe("useEnvio", () => {
  it("reporta el fallo con la funcionalidad que envía y lo deja a la vista", async () => {
    const fallo = new Error("sin red");
    const { result } = renderHook(() => useEnvio("auth"));

    await act(async () => result.current.enviar(() => Promise.reject(fallo)));

    expect(reportError).toHaveBeenCalledWith(fallo, { feature: "auth" });
    expect(result.current.fallo).toBe(true);
  });
});
