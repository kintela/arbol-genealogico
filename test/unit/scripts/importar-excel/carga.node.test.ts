import { describe, expect, it } from "vitest";
import { diferencias, type Guardado } from "../../../../scripts/importar-excel/carga.ts";
import type { Aprobacion } from "../../../../scripts/importar-excel/aprobacion.ts";
import { casados, hijoDe, persona } from "../../../utils/aprobacion-ficticia.ts";

const ficha = (id: string, ref: `F${number}`, nombre: string) => ({ id, ...persona(ref, nombre) });

const APROBADA: Aprobacion = {
  excel: "",
  rutaDelExcel: "",
  decisiones: "",
  sello: "",
  huellaDeClaros: "",
  huellaDeContenido: "",
  personas: [ficha("a", "F2", "Juan"), ficha("b", "F3", "Marta "), ficha("c", "F4", "Eva")],
  progenitores: [hijoDe("F4", "F2")],
  parejas: [casados("F2", "F3", "1894")],
};

// La base guarda los textos recortados y cada pareja con el id menor primero
const IGUAL: Guardado = {
  arboles: 1,
  personas: APROBADA.personas.map(({ id, nombre }) => ({ id, nombre: nombre.trim(), apellidos: "", nacimiento: null, defuncion: null })),
  progenitores: [{ hijo_id: "c", progenitor_id: "a" }],
  parejas: [{ persona_a_id: "a", persona_b_id: "b", tipo: "casados", inicio: "1894", fin: null }],
};

describe("diferencias (RF-24)", () => {
  it("sin cambios no hay ninguna, aunque la base recorte los espacios", () => {
    expect(diferencias(APROBADA, IGUAL)).toEqual([]);
  });

  it("señala lo que falta, con su posición en el informe", () => {
    expect(diferencias(APROBADA, { ...IGUAL, personas: IGUAL.personas.slice(0, 2), progenitores: [], parejas: [] })).toEqual([
      "F4: falta la ficha",
      "F4, F2: falta el progenitor",
      "F2, F3: falta la pareja",
    ]);
  });

  it("señala una pareja cambiada y lo añadido después", () => {
    const guardado: Guardado = {
      ...IGUAL,
      personas: [...IGUAL.personas, { id: "z", nombre: "Luis", apellidos: "", nacimiento: null, defuncion: null }],
      progenitores: [...IGUAL.progenitores, { hijo_id: "c", progenitor_id: "z" }],
      parejas: [
        { ...IGUAL.parejas[0]!, tipo: "separados" },
        { persona_a_id: "c", persona_b_id: "z", tipo: "pareja", inicio: null, fin: null },
      ],
    };
    expect(diferencias(APROBADA, guardado)).toEqual([
      "F2, F3: la pareja es distinta",
      "1 fichas que no están en lo aprobado",
      "1 progenitores que no están en lo aprobado",
      "1 parejas que no están en lo aprobado",
    ]);
  });
});
