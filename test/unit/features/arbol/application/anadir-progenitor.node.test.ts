import { describe, expect, it } from "vitest";
import { anadirProgenitor } from "@/features/arbol/application/anadir-progenitor";
import { createInMemoryArbolRepository } from "@/features/arbol/infrastructure/in-memory-arbol-repository";
import { arbolDe } from "./datos";

const PERSONAS = ["ana", "luis", "eva", "juan"];
const ANA_Y_LUIS = { hijoId: "ana", progenitorId: "luis" };

describe("anadirProgenitor", () => {
  it("guarda el vínculo", async () => {
    const repo = createInMemoryArbolRepository({ arbol: arbolDe(PERSONAS) });

    expect(await anadirProgenitor(repo)(ANA_Y_LUIS)).toEqual({ ok: true });
    expect((await repo.leer()).filiaciones).toEqual([ANA_Y_LUIS]);
  });


  it.each([
    ["ficha_no_disponible", { hijoId: "otra", progenitorId: "luis" }],
    ["ficha_no_disponible", { hijoId: "otra", progenitorId: "nadie" }],
    ["uno_mismo", { hijoId: "ana", progenitorId: "ana" }],
    ["progenitor_no_disponible", { hijoId: "ana", progenitorId: "nadie" }],
  ])("rechaza con %s y no cambia nada", async (motivo, filiacion) => {
    const arbol = arbolDe(PERSONAS, ANA_Y_LUIS);
    const repo = createInMemoryArbolRepository({ arbol });

    expect(await anadirProgenitor(repo)(filiacion)).toEqual({ ok: false, motivo });
    expect(await repo.leer()).toBe(arbol);
  });

  it("de dos peticiones a la vez sobre Ana con un progenitor, acepta una", async () => {
    const repo = createInMemoryArbolRepository({ arbol: arbolDe(PERSONAS, ANA_Y_LUIS) });
    const anadir = anadirProgenitor(repo);

    const resultados = await Promise.all([
      anadir({ hijoId: "ana", progenitorId: "eva" }),
      anadir({ hijoId: "ana", progenitorId: "juan" }),
    ]);

    expect(resultados).toEqual([{ ok: true }, { ok: false, motivo: "maximo_progenitores" }]);
    expect((await repo.leer()).filiaciones).toHaveLength(2);
  });
});
