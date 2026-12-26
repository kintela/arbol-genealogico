import { describe, expect, it } from "vitest";
import { sessionContext } from "@/shared/observability/context";

describe("contexto de sesión", () => {
  it("segmenta por conexión y tamaño de pantalla", () => {
    expect(sessionContext({ connection: { effectiveType: "3g", saveData: true }, width: 375 })).toEqual({
      connection: "3g",
      save_data: "true",
      viewport: "mobile",
    });
  });

  it.each([
    [639, "mobile"],
    [640, "tablet"],
    [1023, "tablet"],
    [1024, "desktop"],
  ])("un ancho de %i px es %s", (width, viewport) => {
    expect(sessionContext({ width }).viewport).toBe(viewport);
  });

  it("sin datos de conexión (Safari, Firefox) la marca como desconocida", () => {
    expect(sessionContext({ width: 1280 })).toMatchObject({ connection: "desconocida", save_data: "false" });
  });
});
