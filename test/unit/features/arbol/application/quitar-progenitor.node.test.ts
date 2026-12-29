import { describe, expect, it } from "vitest";
import { quitarProgenitor } from "@/features/arbol/application/quitar-progenitor";
import { createInMemoryArbolRepository } from "@/features/arbol/infrastructure/in-memory-arbol-repository";
import { arbolDe } from "./datos";

const PERSONAS = ["ana", "luis", "eva"];
const ANA_Y_LUIS = { hijoId: "ana", progenitorId: "luis" };
const ANA_Y_EVA = { hijoId: "ana", progenitorId: "eva" };

describe("quitarProgenitor", () => {
  it("elimina solo ese vínculo y conserva las personas", async () => {
    const repo = createInMemoryArbolRepository({ arbol: arbolDe(PERSONAS, ANA_Y_LUIS, ANA_Y_EVA) });

    expect(await quitarProgenitor(repo)(ANA_Y_LUIS)).toEqual({ ok: true });
    expect(await repo.leer()).toEqual(arbolDe(PERSONAS, ANA_Y_EVA));
  });

  it("no cambia nada si la ficha del hijo ya no existe", async () => {
    const arbol = arbolDe(PERSONAS, ANA_Y_LUIS);
    const repo = createInMemoryArbolRepository({ arbol });

    const resultado = await quitarProgenitor(repo)({ hijoId: "otra", progenitorId: "luis" });

    expect(resultado).toEqual({ ok: false, motivo: "ficha_no_disponible" });
    expect(await repo.leer()).toBe(arbol);
  });
});
