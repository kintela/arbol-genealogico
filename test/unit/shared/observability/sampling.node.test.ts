import { describe, expect, it } from "vitest";
import { PHASES, currentPhase, parsePhase, samplingFor } from "@/shared/observability/sampling";

describe("fase del producto", () => {
  it("acepta las tres fases", () => {
    expect(PHASES.map(parsePhase)).toEqual(["mvp", "crecimiento", "escala"]);
  });

  it("rechaza una fase desconocida", () => {
    expect(() => parsePhase("beta")).toThrow('Fase desconocida en app-phase.json: "beta"');
  });

  it("lee la fase de app-phase.json", () => {
    expect(PHASES).toContain(currentPhase());
  });
});

describe("muestreo por fase", () => {
  it("observa más cuanto más temprana es la fase", () => {
    const [mvp, crecimiento, escala] = [samplingFor("mvp"), samplingFor("crecimiento"), samplingFor("escala")];
    expect(mvp.traces).toBeGreaterThan(crecimiento.traces);
    expect(crecimiento.traces).toBeGreaterThan(escala.traces);
    expect(mvp.replaysSession).toBeGreaterThan(escala.replaysSession);
  });

  it("graba siempre las sesiones con error", () => {
    expect(PHASES.map((phase) => samplingFor(phase).replaysOnError)).toEqual([1, 1, 1]);
  });
});
