import { describe, expect, it } from "vitest";
import type { Pareja } from "@/features/arbol/domain/pareja";
import { leerParejaId } from "@/features/arbol/domain/pareja-id";
import { candidatosAPareja, parejasDe } from "@/features/arbol/domain/parejas-de-ficha";
import { idDe } from "../../../../utils/persona-id";
import { arbolDe, persona } from "../application/datos";

function pareja(una: string, otra: string): Pareja {
  const [personaAId, personaBId] = [idDe(una), idDe(otra)].sort() as [Pareja["personaAId"], Pareja["personaBId"]];
  return { id: leerParejaId(idDe(una[0]! + otra[0]!))!, personaAId, personaBId, tipo: "casados", inicio: null, fin: null };
}

describe("parejasDe", () => {
  it("sin parejas no hay ninguna (RF-4)", () => {
    expect(parejasDe({ ...arbolDe(["juan"]), parejas: [] }, idDe("juan"))).toEqual([]);
  });

  it("la misma pareja se ve desde las dos fichas, cada una con la otra persona (RF-2)", () => {
    const juanYMarta = pareja("juan", "marta");
    const arbol = { ...arbolDe(["juan", "marta", "eva"]), parejas: [juanYMarta] };

    expect(parejasDe(arbol, idDe("juan"))).toEqual([{ persona: persona("marta"), pareja: juanYMarta }]);
    expect(parejasDe(arbol, idDe("marta"))).toEqual([{ persona: persona("juan"), pareja: juanYMarta }]);
    expect(parejasDe(arbol, idDe("eva"))).toEqual([]);
  });

  it("van en el orden de la lista de personas, no en el que se guardaron (RF-3)", () => {
    const arbol = { ...arbolDe(["juan", "marta", "eva"]), parejas: [pareja("juan", "marta"), pareja("juan", "eva")] };

    expect(parejasDe(arbol, idDe("juan")).map(({ persona }) => persona.nombre)).toEqual(["eva", "marta"]);
  });
});

describe("candidatosAPareja", () => {
  const arbol = { ...arbolDe(["juan", "marta", "eva", "luisa"]), parejas: [pareja("juan", "marta")] };

  it("son todos menos la propia persona y sus parejas, en el orden de la lista (RF-6)", () => {
    expect(candidatosAPareja(arbol, idDe("juan"))).toEqual([persona("eva"), persona("luisa")]);
  });

  it("sin nadie más en el árbol no hay a quién elegir (RF-7)", () => {
    expect(candidatosAPareja({ ...arbolDe(["juan"]), parejas: [] }, idDe("juan"))).toEqual([]);
  });
});
