import { describe, expect, it } from "vitest";
import { CRASH_FREE_TARGET, evaluateRelease, parseReleases } from "@/shared/observability/releaseHealth";

const release = (crashFreeSessions: number | null, overrides = {}) => ({
  version: "abc123",
  crashFreeSessions,
  sessions: 1000,
  newIssues: 0,
  ...overrides,
});

describe("objetivo de sesiones sin crash por fase", () => {
  it("es más exigente cuanto más madura es la app (escala: error budget 0,1 %)", () => {
    expect(CRASH_FREE_TARGET).toEqual({ mvp: 99, crecimiento: 99.5, escala: 99.9 });
  });
});

describe("salud de una versión", () => {
  it("dentro del objetivo y sin novedades está sana", () => {
    expect(evaluateRelease("escala", release(99.95))).toEqual({ status: "sano", reasons: [], budgetUsed: 50 });
  });

  it("por debajo del objetivo está degradada y dice cuánto error budget consumió", () => {
    expect(evaluateRelease("escala", release(97.9))).toEqual({
      status: "degradado",
      reasons: ["Sesiones sin crash 97.9 % < objetivo 99.9 % (error budget consumido: 2100 %)"],
      budgetUsed: 2100,
    });
  });

  it("dentro del objetivo pero con el doble de crashes que la anterior hay que vigilarla", () => {
    const verdict = evaluateRelease("mvp", release(99.6), release(99.8, { version: "anterior" }));
    expect(verdict.status).toBe("vigilar");
    expect(verdict.reasons).toEqual(["Regresión: tasa de crash 0.4 % frente a 0.2 % en anterior"]);
  });

  it("sin el doble de crashes no es regresión", () => {
    expect(evaluateRelease("mvp", release(99.7), release(99.8)).status).toBe("sano");
  });

  it("sin crashes no hay regresión aunque la anterior tampoco los tuviera", () => {
    expect(evaluateRelease("mvp", release(100), release(100)).status).toBe("sano");
  });

  it("sin datos de la anterior no compara", () => {
    expect(evaluateRelease("mvp", release(99.5), release(null)).status).toBe("sano");
  });

  it("issues nuevos en la versión piden vigilarla", () => {
    expect(evaluateRelease("mvp", release(100, { newIssues: 2 }))).toMatchObject({
      status: "vigilar",
      reasons: ["2 issue(s) nuevo(s) en esta versión"],
    });
  });

  it("con pocas sesiones no juzga", () => {
    expect(evaluateRelease("mvp", release(50, { sessions: 19 }))).toEqual({
      status: "sin-datos",
      reasons: ["19 sesiones: hacen falta 20 para juzgar la versión"],
      budgetUsed: null,
    });
  });

  it("sin datos de sesiones no juzga", () => {
    expect(evaluateRelease("mvp", release(null)).status).toBe("sin-datos");
  });
});

describe("lectura de sentry release list --json", () => {
  it("lee versión, sesiones sin crash, sesiones e issues nuevos", () => {
    const json = [{ version: "v2", newGroups: 3, projects: [{ healthData: { crashFreeSessions: 97.9, totalSessions: 1240 } }] }];
    expect(parseReleases(json)).toEqual([{ version: "v2", crashFreeSessions: 97.9, sessions: 1240, newIssues: 3 }]);
  });

  it("acepta el formato { data } y campos que faltan", () => {
    const json = { data: [{ projects: [{ healthData: { totalSessions24h: 30 } }] }, {}] };
    expect(parseReleases(json)).toEqual([
      { version: "?", crashFreeSessions: null, sessions: 30, newIssues: 0 },
      { version: "?", crashFreeSessions: null, sessions: 0, newIssues: 0 },
    ]);
  });

  it("sin respuesta no hay versiones", () => {
    expect(parseReleases(null)).toEqual([]);
  });
});
