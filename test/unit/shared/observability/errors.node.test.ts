import { describe, expect, it } from "vitest";
import { BusinessError, classifyError, factsOf } from "@/shared/observability/errors";

describe("clasificación de errores", () => {
  it("un error de negocio es grave y se agrupa por su código", () => {
    expect(classifyError(factsOf(new BusinessError("discount.negative", "Descuento negativo")))).toEqual({
      type: "business",
      severity: "high",
      fingerprint: ["business", "discount.negative"],
    });
  });

  it("un error de negocio sin código se agrupa igual", () => {
    expect(classifyError({ name: "BusinessError" }).fingerprint).toEqual(["business", "sin-codigo"]);
  });

  it.each([
    ["ChunkLoadError", "Loading chunk 123 failed."],
    ["Error", "Loading CSS chunk app-layout failed"],
    ["TypeError", "Failed to fetch dynamically imported module: /_next/static/chunks/a.js"],
    ["TypeError", "Importing a module script failed."],
  ])("la carga de chunks (%s: %s) es una sola alerta", (name, message) => {
    expect(classifyError({ name, message })).toEqual({ type: "chunk", severity: "medium", fingerprint: ["chunk-load"] });
  });

  it.each([
    ["TypeError", "Failed to fetch"],
    ["TypeError", "NetworkError when attempting to fetch resource."],
    ["TypeError", "Load failed"],
    ["TimeoutError", "signal timed out"],
    ["AbortError", "The operation was aborted"],
    ["HttpError", "/api/x respondió 503"],
  ])("la red (%s: %s) es leve: se arregla con UX, no con código", (name, message) => {
    expect(classifyError({ name, message })).toEqual({ type: "network", severity: "low", fingerprint: ["network", name] });
  });

  it("un error cuyas trazas son todas de terceros es de terceros", () => {
    const facts = {
      name: "TypeError",
      message: "x is undefined",
      appOrigin: "https://app.example.com",
      frames: [{ filename: "https://cdn.widget.com/w.js" }, { filename: "/app/node_modules/lib/index.js" }, { inApp: false }],
    };
    expect(classifyError(facts)).toEqual({
      type: "third-party",
      severity: "medium",
      fingerprint: ["third-party", "TypeError", "x is undefined"],
    });
  });

  it("si alguna traza es nuestra, no es de terceros", () => {
    const facts = {
      name: "TypeError",
      appOrigin: "https://app.example.com",
      frames: [{ filename: "https://cdn.widget.com/w.js" }, { filename: "https://app.example.com/_next/static/chunks/page.js" }],
    };
    expect(classifyError(facts).type).toBe("unknown");
  });

  it("sin origen de la app, una URL absoluta no basta para ser de terceros", () => {
    expect(classifyError({ frames: [{ filename: "https://cdn.widget.com/w.js" }] }).type).toBe("unknown");
  });

  it("sin trazas ni pistas es desconocido, de severidad media y con la agrupación por defecto", () => {
    expect(classifyError({})).toEqual({ type: "unknown", severity: "medium" });
  });
});

describe("datos de un error", () => {
  it("de un Error toma nombre y mensaje", () => {
    expect(factsOf(new TypeError("boom"))).toEqual({ name: "TypeError", message: "boom" });
  });

  it("de cualquier otra cosa toma su texto", () => {
    expect(factsOf("algo raro")).toEqual({ message: "algo raro" });
  });
});
