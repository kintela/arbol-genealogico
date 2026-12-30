import { describe, expect, it } from "vitest";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import { ordenarPersonas } from "@/features/arbol/domain/orden";
import type { Persona } from "@/features/arbol/domain/persona";
import { idDe } from "../../../../utils/persona-id";

function persona(id: string, nombre: string, apellidos: string, nacimiento: string | null = null): Persona {
  return { id: idDe(id), nombre, apellidos, nacimiento: nacimiento as FechaParcial | null, defuncion: null };
}

function ordenDe(...personas: Persona[]) {
  return ordenarPersonas(personas).map(({ id }) => id);
}

describe("ordenarPersonas: apellidos y nombre", () => {
  it("ordena por apellidos, después por nombre, y deja al final las fichas sin apellidos", () => {
    const orden = ordenDe(
      persona("juan", "Juan", ""),
      persona("luis", "Luis", "Robles Mar"),
      persona("ana", "Ana", "Álvarez Gil"),
      persona("eva", "Eva", "Robles Mar"),
    );

    expect(orden).toEqual(["ana", "eva", "luis", "juan"].map(idDe));
  });
});

describe("ordenarPersonas: homónimos", () => {
  it("va antes el nacimiento más antiguo y después las fichas sin nacimiento", () => {
    const orden = ordenDe(
      persona("sin", "Ana", "Robles Vega"),
      persona("1900", "Ana", "Robles Vega", "1900"),
      persona("1867", "Ana", "Robles Vega", "1867"),
    );

    expect(orden).toEqual(["1867", "1900", "sin"].map(idDe));
  });
});

describe("ordenarPersonas: tildes, mayúsculas y empates", () => {
  it("no distingue tildes ni mayúsculas, así que decide el siguiente criterio", () => {
    const orden = ordenDe(
      persona("tarde", "ana", "alvarez", "1900"),
      persona("pronto", "Ána", "Álvarez", "1867"),
    );

    expect(orden).toEqual(["pronto", "tarde"].map(idDe));
  });

  it("a igualdad de todo, va antes la que se creó antes", () => {
    expect(ordenDe(persona("z", "Ana", "Robles"), persona("a", "Ana", "Robles"))).toEqual(["z", "a"].map(idDe));
  });

  it("un año y su primer mes empatan y decide la creación", () => {
    const orden = ordenDe(persona("mes", "Ana", "Robles", "1867-01"), persona("anio", "Ana", "Robles", "1867"));

    expect(orden).toEqual(["mes", "anio"].map(idDe));
  });

  it("no muta la lista recibida", () => {
    const personas = [persona("b", "Berta", "Ruiz"), persona("a", "Ana", "Ruiz")];

    ordenarPersonas(personas);

    expect(personas.map(({ id }) => id)).toEqual(["b", "a"].map(idDe));
  });
});
