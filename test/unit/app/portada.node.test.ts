import { describe, expect, it } from "vitest";
import nextConfig from "../../../next.config";

describe("la página principal (RF-37)", () => {
  it("lleva siempre a «Mis árboles»: sin sesión, el proxy manda de ahí a entrar", async () => {
    await expect(nextConfig.redirects?.()).resolves.toContainEqual({ source: "/", destination: "/arboles", permanent: false });
  });
});
