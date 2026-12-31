import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.resetModules();
  vi.unstubAllGlobals();
});

describe("salirA", () => {
  it("carga la dirección y deja constancia de que se está saliendo de la página", async () => {
    const assign = vi.fn();
    vi.stubGlobal("location", { assign });
    const { estaSaliendo, salirA } = await import("@/shared/utils/salida");

    expect(estaSaliendo()).toBe(false);
    salirA("/arboles");

    expect(assign).toHaveBeenCalledWith("/arboles");
    expect(estaSaliendo()).toBe(true);
  });
});
