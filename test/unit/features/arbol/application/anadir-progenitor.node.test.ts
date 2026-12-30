import { describe, expect, it, vi } from "vitest";
import { anadirProgenitor } from "@/features/arbol/application/anadir-progenitor";
import { createInMemoryArbolRepository } from "@/features/arbol/infrastructure/in-memory-arbol-repository";
import { ARBOL, almacenDe, arbolDe } from "./datos";
import { idDe } from "../../../../utils/persona-id";

const PERSONAS = ["ana", "luis", "eva", "juan"];
const ANA_Y_LUIS = { hijoId: idDe("ana"), progenitorId: idDe("luis") };

function preparar(arbol = arbolDe(PERSONAS)) {
  const almacen = almacenDe(arbol);
  const repo = createInMemoryArbolRepository(almacen);
  return { almacen, anadir: anadirProgenitor({ repo, avisar: vi.fn() }) };
}

describe("anadirProgenitor", () => {
  it("guarda el vínculo", async () => {
    const { almacen, anadir } = preparar();

    expect(await anadir(ARBOL, ANA_Y_LUIS)).toEqual({ ok: true });
    expect(almacen.arbol.filiaciones).toEqual([ANA_Y_LUIS]);
  });


  it.each([
    ["ficha_no_disponible", { hijoId: idDe("otra"), progenitorId: idDe("luis") }],
    ["ficha_no_disponible", { hijoId: idDe("otra"), progenitorId: idDe("nadie") }],
    ["uno_mismo", { hijoId: idDe("ana"), progenitorId: idDe("ana") }],
    ["progenitor_no_disponible", { hijoId: idDe("ana"), progenitorId: idDe("nadie") }],
  ])("rechaza con %s y no cambia nada", async (motivo, filiacion) => {
    const arbol = arbolDe(PERSONAS, ANA_Y_LUIS);
    const { almacen, anadir } = preparar(arbol);

    expect(await anadir(ARBOL, filiacion)).toEqual({ ok: false, motivo });
    expect(almacen.arbol).toBe(arbol);
  });

  it("de dos peticiones a la vez sobre Ana con un progenitor, acepta una", async () => {
    const { almacen, anadir } = preparar(arbolDe(PERSONAS, ANA_Y_LUIS));

    const resultados = await Promise.all([
      anadir(ARBOL, { hijoId: idDe("ana"), progenitorId: idDe("eva") }),
      anadir(ARBOL, { hijoId: idDe("ana"), progenitorId: idDe("juan") }),
    ]);

    expect(resultados).toEqual([{ ok: true }, { ok: false, motivo: "maximo_progenitores" }]);
    expect(almacen.arbol.filiaciones).toHaveLength(2);
  });
});
