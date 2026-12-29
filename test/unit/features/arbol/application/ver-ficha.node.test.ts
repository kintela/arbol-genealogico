import { describe, expect, it } from "vitest";
import { verFicha } from "@/features/arbol/application/ver-ficha";
import { createInMemoryArbolRepository } from "@/features/arbol/infrastructure/in-memory-arbol-repository";
import { arbolDe, persona } from "./datos";

const ANA_HIJA_DE_LUIS = arbolDe(["ana", "luis"], { hijoId: "ana", progenitorId: "luis" });

describe("verFicha", () => {
  it("devuelve la persona con sus progenitores", async () => {
    const repo = createInMemoryArbolRepository({ arbol: ANA_HIJA_DE_LUIS });

    expect(await verFicha(repo)("ana")).toMatchObject({ persona: persona("ana"), progenitores: [persona("luis")] });
  });

  it("devuelve null si la ficha no existe", async () => {
    expect(await verFicha(createInMemoryArbolRepository())("ana")).toBeNull();
  });
});
