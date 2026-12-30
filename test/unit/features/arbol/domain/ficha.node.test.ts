import { describe, expect, it } from "vitest";
import type { Arbol, Filiacion } from "@/features/arbol/domain/arbol";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import { componerFicha } from "@/features/arbol/domain/ficha";
import type { Persona } from "@/features/arbol/domain/persona";
import { idDe } from "../../../../utils/persona-id";

function persona(id: string, nacimiento: string | null = null): Persona {
  return { id: idDe(id), nombre: id, apellidos: "", nacimiento: nacimiento as FechaParcial | null, defuncion: null };
}

function vinculo(hijoId: string, progenitorId: string): Filiacion {
  return { hijoId: idDe(hijoId), progenitorId: idDe(progenitorId) };
}

describe("componerFicha", () => {
  it("da la persona y sus progenitores", () => {
    const [ana, luis, eva] = [persona("ana"), persona("luis"), persona("eva")];
    const arbol: Arbol = { personas: [ana, luis, eva], filiaciones: [vinculo("ana", "eva"), vinculo("ana", "luis")] };

    expect(componerFicha(arbol, idDe("ana"))).toMatchObject({ persona: ana, progenitores: [eva, luis] });
  });
});

describe("componerFicha: ficha inexistente", () => {
  it("no hay ficha", () => {
    expect(componerFicha({ personas: [persona("ana")], filiaciones: [] }, idDe("nadie"))).toBeNull();
  });
});

describe("componerFicha: candidatos a progenitor", () => {
  it("ofrece a todos menos a sí misma y a sus progenitores, descendientes incluidos y en el orden de la lista", () => {
    const [ana, luis, juan, eva] = ["ana", "luis", "juan", "eva"].map((id) => persona(id));
    const filiaciones = [vinculo("ana", "luis"), vinculo("eva", "ana")];

    const ficha = componerFicha({ personas: [ana!, luis!, juan!, eva!], filiaciones }, idDe("ana"));

    expect(ficha?.candidatos).toEqual([eva, juan]);
  });
});

describe("componerFicha: si se puede añadir otro progenitor", () => {
  const personas = ["ana", "luis", "eva"].map((id) => persona(id));

  it.each([
    [0, [], true],
    [1, [vinculo("ana", "luis")], true],
    [2, [vinculo("ana", "luis"), vinculo("ana", "eva")], false],
  ])("con %i progenitores: %s", (_, filiaciones, puede) => {
    expect(componerFicha({ personas, filiaciones }, idDe("ana"))?.puedeAnadirProgenitor).toBe(puede);
  });

  it("puede añadir aunque no haya a quién elegir", () => {
    const arbol = { personas: [persona("ana")], filiaciones: [] };

    expect(componerFicha(arbol, idDe("ana"))).toMatchObject({ puedeAnadirProgenitor: true, candidatos: [] });
  });
});
