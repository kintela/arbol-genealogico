import { describe, expect, it } from "vitest";
import type { Filiacion } from "@/features/arbol/domain/arbol";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import { anadirProgenitor, primerVinculoIncompatible, quitarProgenitor, vinculoNombrado } from "@/features/arbol/domain/filiacion";
import type { ArbolConParejas } from "@/features/arbol/domain/pareja";
import type { Persona } from "@/features/arbol/domain/persona";
import { idDe } from "../../../../utils/persona-id";
import { arbolDe } from "../application/datos";

function persona(id: string): Persona {
  return { id: idDe(id), nombre: id, apellidos: "", nacimiento: null, defuncion: null };
}

const PERSONAS = ["ana", "luis", "eva", "juan"].map((id) => persona(id));

function vinculo(hijoId: string, progenitorId: string): Filiacion {
  return { hijoId: idDe(hijoId), progenitorId: idDe(progenitorId) };
}

function arbolCon(...filiaciones: Filiacion[]): ArbolConParejas {
  return { personas: PERSONAS, filiaciones, parejas: [] };
}

describe("anadirProgenitor", () => {
  it("guarda el primer progenitor", () => {
    expect(anadirProgenitor(arbolCon(), vinculo("ana", "luis"))).toEqual({
      arbol: arbolCon(vinculo("ana", "luis")),
      resultado: { ok: true },
    });
  });

  it("guarda el segundo sin perder el primero", () => {
    const { arbol, resultado } = anadirProgenitor(arbolCon(vinculo("ana", "luis")), vinculo("ana", "eva"));

    expect(resultado).toEqual({ ok: true });
    expect(arbol).toEqual(arbolCon(vinculo("ana", "luis"), vinculo("ana", "eva")));
  });
});

describe("anadirProgenitor: rechazos", () => {
  it("no deja que una persona sea su propio progenitor y devuelve el mismo árbol", () => {
    const arbol = arbolCon();

    const cambio = anadirProgenitor(arbol, vinculo("ana", "ana"));

    expect(cambio.resultado).toEqual({ ok: false, motivo: "uno_mismo" });
    expect(cambio.arbol).toBe(arbol);
  });


  it("no duplica un vínculo que ya existe", () => {
    const arbol = arbolCon(vinculo("ana", "luis"));

    const cambio = anadirProgenitor(arbol, vinculo("ana", "luis"));

    expect(cambio.resultado).toEqual({ ok: false, motivo: "vinculo_repetido" });
    expect(cambio.arbol).toBe(arbol);
  });


  it("rechaza un tercer progenitor y conserva los dos que había", () => {
    const arbol = arbolCon(vinculo("ana", "luis"), vinculo("ana", "eva"));

    const cambio = anadirProgenitor(arbol, vinculo("ana", "juan"));

    expect(cambio.resultado).toEqual({ ok: false, motivo: "maximo_progenitores" });
    expect(cambio.arbol).toBe(arbol);
  });


  it("rechaza un ciclo directo: el hijo como progenitor de su progenitor", () => {
    const arbol = arbolCon(vinculo("ana", "luis"));

    const cambio = anadirProgenitor(arbol, vinculo("luis", "ana"));

    expect(cambio.resultado).toEqual({ ok: false, motivo: "ciclo" });
    expect(cambio.arbol).toBe(arbol);
  });


  it("rechaza un ciclo de tres niveles", () => {
    const arbol = arbolCon(vinculo("luis", "juan"), vinculo("ana", "luis"));

    expect(anadirProgenitor(arbol, vinculo("juan", "ana")).resultado).toEqual({ ok: false, motivo: "ciclo" });
  });


  it("admite un antepasado común, que no es un ciclo", () => {
    const arbol = arbolCon(vinculo("luis", "juan"), vinculo("eva", "juan"), vinculo("ana", "luis"));

    expect(anadirProgenitor(arbol, vinculo("ana", "eva")).resultado).toEqual({ ok: true });
  });


  it.each([
    ["el hijo", vinculo("nadie", "luis")],
    ["el progenitor", vinculo("ana", "nadie")],
  ])("rechaza el vínculo si no existe %s", (_, filiacion) => {
    const arbol = arbolCon();

    const cambio = anadirProgenitor(arbol, filiacion);

    expect(cambio.resultado).toEqual({ ok: false, motivo: "ficha_no_disponible" });
    expect(cambio.arbol).toBe(arbol);
  });


  it.each([
    ["ficha inexistente", vinculo("ana", "nadie"), "ficha_no_disponible"],
    ["ficha inexistente antes que uno mismo", vinculo("nadie", "nadie"), "ficha_no_disponible"],
    ["uno mismo", vinculo("ana", "ana"), "uno_mismo"],
    ["vínculo repetido", vinculo("ana", "luis"), "vinculo_repetido"],
    ["máximo antes que ciclo", vinculo("ana", "juan"), "maximo_progenitores"],
  ])("con varias reglas incumplidas informa solo de la primera: %s", (_, filiacion, motivo) => {
    const arbol = arbolCon(vinculo("ana", "luis"), vinculo("ana", "eva"), vinculo("juan", "ana"));

    expect(anadirProgenitor(arbol, filiacion).resultado).toEqual({ ok: false, motivo });
  });
});

function arbolConNacimientos(luis: string | null, ana: string | null): ArbolConParejas {
  const nacidoEn = (id: string, nacimiento: string | null): Persona => ({ ...persona(id), nacimiento: nacimiento as FechaParcial | null });
  return { personas: [nacidoEn("luis", luis), nacidoEn("ana", ana)], filiaciones: [], parejas: [] };
}

describe("anadirProgenitor: 12 años de diferencia", () => {
  it("rechaza a quien nació en 1900 como progenitor de quien nació en 1867 y devuelve el mismo árbol", () => {
    const arbol = arbolConNacimientos("1900", "1867");

    const cambio = anadirProgenitor(arbol, vinculo("ana", "luis"));

    expect(cambio.resultado).toEqual({ ok: false, motivo: "edad_minima" });
    expect(cambio.arbol).toBe(arbol);
  });

  it.each([
    ["1866", "1867", false],
    ["1856", "1867", false],
    ["1855", "1867", true],
    ["1855-03-12", "1867-03-12", true],
    ["1855-03-13", "1867-03-12", false],
    ["1855-03", "1867-03", true],
    ["1855-04", "1867-03", false],
    ["1888-02-29", "1900-02-28", false],
    ["1888-02-29", "1900-03-01", true],
  ])("progenitor nacido en %s e hijo nacido en %s: se permite, %s", (luis, ana, permitido) => {
    expect(anadirProgenitor(arbolConNacimientos(luis, ana), vinculo("ana", "luis")).resultado.ok).toBe(permitido);
  });

  it.each([
    [null, "1867"],
    ["1900", null],
    [null, null],
  ])("permite el vínculo si falta algún nacimiento (%s, %s)", (luis, ana) => {
    expect(anadirProgenitor(arbolConNacimientos(luis, ana), vinculo("ana", "luis")).resultado).toEqual({ ok: true });
  });

  it("informa del ciclo antes que de los 12 años", () => {
    const arbol = { ...arbolConNacimientos("1840", "1867"), filiaciones: [vinculo("ana", "luis")] };

    expect(anadirProgenitor(arbol, vinculo("luis", "ana")).resultado).toEqual({ ok: false, motivo: "ciclo" });
  });

  it("informa del máximo de progenitores antes que de los 12 años", () => {
    const base = arbolConNacimientos("1900", "1867");
    const arbol = {
      ...base,
      personas: [...base.personas, persona("eva"), persona("juan")],
      filiaciones: [vinculo("ana", "eva"), vinculo("ana", "juan")],
    };

    expect(anadirProgenitor(arbol, vinculo("ana", "luis")).resultado).toEqual({ ok: false, motivo: "maximo_progenitores" });
  });
});

describe("quitarProgenitor", () => {
  it("elimina solo ese vínculo y conserva las personas y el resto", () => {
    const arbol = arbolCon(vinculo("ana", "luis"), vinculo("ana", "eva"), vinculo("juan", "luis"));

    expect(quitarProgenitor(arbol, vinculo("ana", "luis"))).toEqual({
      arbol: arbolCon(vinculo("ana", "eva"), vinculo("juan", "luis")),
      resultado: { ok: true },
    });
  });


  it("no da error ni cambia nada si el vínculo ya no existe", () => {
    const arbol = arbolCon(vinculo("ana", "eva"));

    const cambio = quitarProgenitor(arbol, vinculo("ana", "luis"));

    expect(cambio.resultado).toEqual({ ok: true });
    expect(cambio.arbol).toBe(arbol);
  });


  it("informa de que la ficha del hijo ya no está disponible", () => {
    const arbol = arbolCon();

    const cambio = quitarProgenitor(arbol, vinculo("nadie", "luis"));

    expect(cambio.resultado).toEqual({ ok: false, motivo: "ficha_no_disponible" });
    expect(cambio.arbol).toBe(arbol);
  });
});

describe("primerVinculoIncompatible", () => {
  function ficha(id: string, nombre: string, apellidos: string, nacimiento: string | null): Persona {
    return { id: idDe(id), nombre, apellidos, nacimiento: nacimiento as FechaParcial | null, defuncion: null };
  }

  const fecha = (texto: string) => texto as FechaParcial;
  const LUIS = ficha("luis", "Luis", "Robles Mar", "1840");
  const ANA = ficha("ana", "Ana", "Robles Vega", "1867");
  const NOMBRE_LUIS = { nombre: "Luis", apellidos: "Robles Mar" };
  const NOMBRE_ANA = { nombre: "Ana", apellidos: "Robles Vega" };

  it("no encuentra ninguno si todos cumplen la regla", () => {
    const arbol = { personas: [LUIS, ANA], filiaciones: [vinculo("ana", "luis")] };

    expect(primerVinculoIncompatible(arbol, idDe("ana"), fecha("1852"))).toBeUndefined();
  });

  it("nombra al progenitor y al hijo cuando el que se edita es el progenitor", () => {
    const arbol = { personas: [LUIS, ANA], filiaciones: [vinculo("ana", "luis")] };

    expect(primerVinculoIncompatible(arbol, idDe("luis"), fecha("1900"))).toEqual({ progenitor: NOMBRE_LUIS, hijo: NOMBRE_ANA });
  });

  it("nombra al progenitor cuando el que se edita es el hijo", () => {
    const arbol = { personas: [LUIS, ANA], filiaciones: [vinculo("ana", "luis")] };

    expect(primerVinculoIncompatible(arbol, idDe("ana"), fecha("1851"))).toEqual({ progenitor: NOMBRE_LUIS, hijo: NOMBRE_ANA });
  });

  it("nombra antes a los progenitores que a los hijos", () => {
    const eva = ficha("eva", "Eva", "Robles", "1850");
    const arbol = { personas: [LUIS, ANA, eva], filiaciones: [vinculo("eva", "ana"), vinculo("ana", "luis")] };

    expect(primerVinculoIncompatible(arbol, idDe("ana"), fecha("1845"))).toEqual({ progenitor: NOMBRE_LUIS, hijo: NOMBRE_ANA });
  });

  it("entre varios hijos nombra al primero según el orden de la lista", () => {
    const eva = ficha("eva", "Eva", "Robles Mar", "1870");
    const ana = ficha("ana", "Ana", "Álvarez Gil", "1867");
    const arbol = { personas: [LUIS, eva, ana], filiaciones: [vinculo("eva", "luis"), vinculo("ana", "luis")] };

    expect(primerVinculoIncompatible(arbol, idDe("luis"), fecha("1900"))?.hijo).toEqual({ nombre: "Ana", apellidos: "Álvarez Gil" });
  });

  it("entre progenitores homónimos nombra al creado antes, aunque se vinculara después", () => {
    const primero = ficha("luis-1", "Luis", "Robles Mar", "1840");
    const segundo = ficha("luis-2", "LUIS", "Robles Mar", "1840");
    const arbol = { personas: [primero, segundo, ANA], filiaciones: [vinculo("ana", "luis-2"), vinculo("ana", "luis-1")] };

    expect(primerVinculoIncompatible(arbol, idDe("ana"), fecha("1851"))?.progenitor).toEqual(NOMBRE_LUIS);
  });

  it("no encuentra ninguno si se borra el nacimiento", () => {
    const arbol = { personas: [LUIS, ANA], filiaciones: [vinculo("ana", "luis")] };

    expect(primerVinculoIncompatible(arbol, idDe("luis"), null)).toBeUndefined();
  });

  it("no encuentra ninguno si la ficha no existe", () => {
    const arbol = { personas: [LUIS, ANA], filiaciones: [vinculo("ana", "luis")] };

    expect(primerVinculoIncompatible(arbol, idDe("nadie"), fecha("1900"))).toBeUndefined();
  });
});

describe("vinculoNombrado", () => {
  const arbol = arbolDe(["ana", "luis"]);

  it("da los nombres de los dos", () => {
    expect(vinculoNombrado(arbol, { hijoId: idDe("ana"), progenitorId: idDe("luis") })).toEqual({
      progenitor: { nombre: "luis", apellidos: "" },
      hijo: { nombre: "ana", apellidos: "" },
    });
  });

  it.each([
    { hijoId: idDe("nadie"), progenitorId: idDe("luis") },
    { hijoId: idDe("ana"), progenitorId: idDe("nadie") },
  ])("sin uno de los dos no hay vínculo que nombrar", (filiacion) => {
    expect(vinculoNombrado(arbol, filiacion)).toBeUndefined();
  });
});
