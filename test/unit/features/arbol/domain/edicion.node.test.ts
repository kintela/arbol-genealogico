import { describe, expect, it } from "vitest";
import { editarFicha } from "@/features/arbol/domain/edicion";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import type { ArbolConParejas } from "@/features/arbol/domain/pareja";
import type { EntradaPersona, Persona } from "@/features/arbol/domain/persona";
import { idDe } from "../../../../utils/persona-id";

const HOY = "2026-12-28" as FechaParcial;

function persona(id: string, nombre: string, nacimiento: string | null): Persona {
  return { id: idDe(id), nombre, apellidos: "", nacimiento: nacimiento as FechaParcial | null, defuncion: null };
}

function entrada(campos: Partial<EntradaPersona>): EntradaPersona {
  return { nombre: "Ana", apellidos: "", nacimiento: "", defuncion: "", ...campos };
}

describe("editarFicha", () => {
  it("guarda los cambios válidos y conserva los vínculos", () => {
    const filiaciones = [{ hijoId: idDe("ana"), progenitorId: idDe("luis") }];
    const luis = persona("luis", "Luis", "1840");
    const arbol: ArbolConParejas = { personas: [luis, persona("ana", "Ana", "1867")], filiaciones, parejas: [] };

    const cambio = editarFicha(arbol, idDe("ana"), { entrada: entrada({ nombre: "Anna", nacimiento: "1867" }), hoy: HOY });

    expect(cambio).toEqual({ arbol: { personas: [luis, persona("ana", "Anna", "1867")], filiaciones, parejas: [] }, resultado: { ok: true } });
  });
});

describe("editarFicha: ficha inexistente", () => {
  it("informa de que no está disponible y devuelve el mismo árbol", () => {
    const arbol: ArbolConParejas = { personas: [], filiaciones: [], parejas: [] };

    const cambio = editarFicha(arbol, idDe("ana"), { entrada: entrada({}), hoy: HOY });

    expect(cambio.resultado).toEqual({ ok: false, motivo: "ficha_no_disponible" });
    expect(cambio.arbol).toBe(arbol);
  });
});

function conNombres(id: string, nombre: string, apellidos: string, nacimiento: string | null): Persona {
  return { ...persona(id, nombre, nacimiento), apellidos };
}

/** Luis es progenitor de Ana. */
function familia(deLuis: string | null, deAna: string, ...otras: Persona[]): ArbolConParejas {
  return {
    personas: [conNombres("luis", "Luis", "Robles Mar", deLuis), conNombres("ana", "Ana", "Robles Vega", deAna), ...otras],
    filiaciones: [{ hijoId: idDe("ana"), progenitorId: idDe("luis") }],
    parejas: [],
  };
}

const LUIS = { nombre: "Luis", apellidos: "Robles Mar" };
const ANA = { nombre: "Ana", apellidos: "Robles Vega" };

function rechazo(vinculo: object, errores: object = {}) {
  return { ok: false, motivo: "datos_no_validos", errores, vinculo };
}

function editar(arbol: ArbolConParejas, nombre: string, campos: Partial<EntradaPersona>) {
  return editarFicha(arbol, idDe(nombre), { entrada: entrada(campos), hoy: HOY });
}

describe("editarFicha: 12 años de diferencia (RF-35)", () => {
  it("rechaza el cambio de Luis y lo nombra como está guardado", () => {
    const { resultado } = editar(familia("1840", "1867"), "luis", { nombre: "Lucas", nacimiento: "1900" });

    expect(resultado).toEqual(rechazo({ progenitor: LUIS, hijo: ANA }));
  });

  it.each([
    ["el nacimiento de Ana a 1851", familia("1840", "1867"), "ana", "1851"],
    ["un nacimiento a Luis, que no tenía", familia(null, "1867"), "luis", "1900"],
  ])("rechaza cambiar %s", (_caso, arbol, id, nacimiento) => {
    expect(editar(arbol, id, { nacimiento }).resultado).toEqual(rechazo({ progenitor: LUIS, hijo: ANA }));
  });

  it.each([
    ["el nacimiento de Ana a 1852", "ana", "1852"],
    ["vacío el nacimiento de Luis", "luis", ""],
  ])("guarda %s y conserva el vínculo", (_caso, id, nacimiento) => {
    const arbol = familia("1840", "1867");

    const cambio = editar(arbol, id, { nacimiento });

    expect(cambio.resultado).toEqual({ ok: true });
    expect(cambio.arbol.filiaciones).toEqual(arbol.filiaciones);
  });

  it("nombra antes al progenitor que al hijo", () => {
    const eva = conNombres("eva", "Eva", "", "1890");
    const arbol = familia("1840", "1867", eva);
    const conEva = { ...arbol, filiaciones: [...arbol.filiaciones, { hijoId: idDe("eva"), progenitorId: idDe("ana") }] };

    expect(editar(conEva, "ana", { nacimiento: "1845" }).resultado).toEqual(rechazo({ progenitor: LUIS, hijo: ANA }));
  });

  it("nombra al primer hijo según el orden de la lista", () => {
    const eva = conNombres("eva", "Eva", "Robles Mar", "1870");
    const alvarez = conNombres("otra", "Ana", "Álvarez Gil", "1867");
    const arbol: ArbolConParejas = {
      parejas: [],
      personas: [conNombres("luis", "Luis", "Robles Mar", "1840"), eva, alvarez],
      filiaciones: [{ hijoId: idDe("eva"), progenitorId: idDe("luis") }, { hijoId: idDe("otra"), progenitorId: idDe("luis") }],
    };

    expect(editar(arbol, "luis", { nacimiento: "1900" }).resultado).toEqual(
      rechazo({ progenitor: LUIS, hijo: { nombre: "Ana", apellidos: "Álvarez Gil" } }),
    );
  });
});

describe("editarFicha: errores de campos y 12 años (RF-24)", () => {
  it("muestra a la vez el nombre vacío y los 12 años", () => {
    const { resultado } = editar(familia("1840", "1867"), "ana", { nombre: "", nacimiento: "1845" });

    expect(resultado).toEqual(rechazo({ progenitor: LUIS, hijo: ANA }, { nombre: "obligatorio" }));
  });
});

describe("editarFicha: un solo motivo en el nacimiento y rechazo sin cambios", () => {
  it("con un nacimiento futuro no añade el error de 12 años", () => {
    const { resultado } = editar(familia("1840", "1867"), "luis", { nombre: "Luis", nacimiento: "2027" });

    expect(resultado).toStrictEqual({ ok: false, motivo: "datos_no_validos", errores: { nacimiento: "futura" } });
  });
});

describe("editarFicha: 12 años y defunción", () => {
  it("muestra a la vez los 12 años y la defunción anterior al nacimiento", () => {
    const { resultado } = editar(familia("1840", "1867"), "luis", { nacimiento: "1900", defuncion: "1880" });

    expect(resultado).toEqual(rechazo({ progenitor: LUIS, hijo: ANA }, { defuncion: "anterior_al_nacimiento" }));
  });

  it("un rechazo devuelve el mismo árbol", () => {
    const arbol = familia("1840", "1867");

    expect(editar(arbol, "luis", { nacimiento: "1900" }).arbol).toBe(arbol);
  });
});

describe("editarFicha sobre una ficha que no existe (RF-42 de la spec 002)", () => {
  it.each([idDe("nadie"), null])("con datos no válidos dice antes que la ficha no está disponible (%s)", (id) => {
    const arbol = { personas: [], filiaciones: [], parejas: [] };
    const entrada = { nombre: "", apellidos: "", nacimiento: "ayer", defuncion: "" };

    const { resultado } = editarFicha(arbol, id, { entrada, hoy: "2026-12-28" as FechaParcial });

    expect(resultado).toEqual({ ok: false, motivo: "ficha_no_disponible" });
  });
});
