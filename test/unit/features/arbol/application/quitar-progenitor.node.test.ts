import { describe, expect, it, vi } from "vitest";
import { quitarProgenitor } from "@/features/arbol/application/quitar-progenitor";
import { createInMemoryArbolRepository } from "@/features/arbol/infrastructure/in-memory-arbol-repository";
import { ARBOL, almacenDe, arbolDe } from "./datos";
import { idDe } from "../../../../utils/persona-id";

const PERSONAS = ["ana", "luis", "eva"];
const ANA_Y_LUIS = { hijoId: idDe("ana"), progenitorId: idDe("luis") };
const ANA_Y_EVA = { hijoId: idDe("ana"), progenitorId: idDe("eva") };

function preparar(arbol: ReturnType<typeof arbolDe>) {
  const almacen = almacenDe(arbol);
  const repo = createInMemoryArbolRepository(almacen);
  return { almacen, quitar: quitarProgenitor({ repo, avisar: vi.fn() }) };
}

describe("quitarProgenitor", () => {
  it("elimina solo ese vínculo y conserva las personas", async () => {
    const { almacen, quitar } = preparar(arbolDe(PERSONAS, ANA_Y_LUIS, ANA_Y_EVA));

    expect(await quitar(ARBOL, ANA_Y_LUIS)).toEqual({ ok: true });
    expect(almacen.arbol).toEqual(arbolDe(PERSONAS, ANA_Y_EVA));
  });

  it("no cambia nada si la ficha del hijo ya no existe", async () => {
    const arbol = arbolDe(PERSONAS, ANA_Y_LUIS);
    const { almacen, quitar } = preparar(arbol);

    const resultado = await quitar(ARBOL, { hijoId: idDe("otra"), progenitorId: idDe("luis") });

    expect(resultado).toEqual({ ok: false, motivo: "ficha_no_disponible" });
    expect(almacen.arbol).toBe(arbol);
  });
});
