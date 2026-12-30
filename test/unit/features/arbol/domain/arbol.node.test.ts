import { describe, expect, it } from "vitest";
import { anadirPersona, ARBOL_VACIO, editarPersona, type Arbol } from "@/features/arbol/domain/arbol";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import type { Persona } from "@/features/arbol/domain/persona";
import { idDe } from "../../../../utils/persona-id";

function persona(id: string, datos: Partial<Persona> = {}): Persona {
  return { id: idDe(id), nombre: "Ana", apellidos: "Robles Vega", nacimiento: null, defuncion: null, ...datos };
}

describe("anadirPersona", () => {
  it("añade una persona a un árbol vacío", () => {
    const ana = persona("ana");

    expect(anadirPersona(ARBOL_VACIO, ana)).toEqual({
      arbol: { personas: [ana], filiaciones: [] },
      resultado: { ok: true },
    });
  });
});

describe("anadirPersona: árbol con personas", () => {
  it("la añade al final y conserva las personas y los vínculos", () => {
    const [ana, luis, eva] = [persona("ana"), persona("luis"), persona("eva")];
    const filiaciones = [{ hijoId: idDe("ana"), progenitorId: idDe("luis") }];

    const { arbol } = anadirPersona({ personas: [ana, luis], filiaciones }, eva);

    expect(arbol).toEqual({ personas: [ana, luis, eva], filiaciones });
  });
});

function arbolCon(cantidad: number): Arbol {
  return { personas: Array.from({ length: cantidad }, (_, i) => persona(`p${i}`)), filiaciones: [] };
}

describe("anadirPersona: tope de fichas", () => {
  it("admite la ficha número 500", () => {
    const { arbol, resultado } = anadirPersona(arbolCon(499), persona("nueva"));

    expect(resultado).toEqual({ ok: true });
    expect(arbol.personas).toHaveLength(500);
  });

  it("rechaza la 501 y devuelve el mismo árbol", () => {
    const lleno = arbolCon(500);

    const cambio = anadirPersona(lleno, persona("nueva"));

    expect(cambio.resultado).toEqual({ ok: false, motivo: "limite_de_fichas" });
    expect(cambio.arbol).toBe(lleno);
  });
});

describe("editarPersona", () => {
  it("cambia los datos y conserva vínculos y posición", () => {
    const [luis, ana, eva] = [persona("luis"), persona("ana", { nacimiento: "1867" as FechaParcial }), persona("eva")];
    const filiaciones = [{ hijoId: idDe("ana"), progenitorId: idDe("luis") }];
    const anna = { ...ana, nombre: "Anna" };

    const cambio = editarPersona({ personas: [luis, ana, eva], filiaciones }, anna);

    expect(cambio).toEqual({ arbol: { personas: [luis, anna, eva], filiaciones }, resultado: { ok: true } });
  });
});

describe("editarPersona: límites y rechazos", () => {
  it("permite editar con el árbol lleno", () => {
    const { resultado } = editarPersona(arbolCon(500), persona("p0", { nombre: "Anna" }));

    expect(resultado).toEqual({ ok: true });
  });

  it("rechaza una ficha que no existe y devuelve el mismo árbol", () => {
    const arbol = arbolCon(1);

    const cambio = editarPersona(arbol, persona("otra"));

    expect(cambio.resultado).toEqual({ ok: false, motivo: "ficha_no_disponible" });
    expect(cambio.arbol).toBe(arbol);
  });
});

describe("inmutabilidad", () => {
  it("añadir y editar no mutan la entrada", () => {
    const arbol = arbolCon(2);
    const copia = structuredClone(arbol);

    anadirPersona(arbol, persona("nueva"));
    editarPersona(arbol, persona("p0", { nombre: "Anna" }));

    expect(arbol).toEqual(copia);
  });
});
