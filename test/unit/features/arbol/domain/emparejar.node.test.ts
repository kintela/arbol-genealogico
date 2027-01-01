import { describe, expect, it } from "vitest";
import { anadirPareja, cambiarPareja, quitarPareja } from "@/features/arbol/domain/emparejar";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import type { ArbolConParejas } from "@/features/arbol/domain/pareja";
import { leerParejaId, type ParejaId } from "@/features/arbol/domain/pareja-id";
import type { Persona } from "@/features/arbol/domain/persona";
import type { PersonaId } from "@/features/arbol/domain/persona-id";
import { idDe } from "../../../../utils/persona-id";

const HOY = "2026-12-31" as FechaParcial;
const PAREJA = leerParejaId("00000000-0000-4000-8000-0000000000c1")!;
const PAREJA_QUITADA = leerParejaId("00000000-0000-4000-8000-0000000000c2")!;

const persona = (nombre: string): Persona => ({ id: idDe(nombre), nombre, apellidos: "", nacimiento: null, defuncion: null });

const ARBOL: ArbolConParejas = { personas: [persona("Juan"), persona("Marta")], filiaciones: [], parejas: [] };

describe("anadirPareja: una pareja sin fechas", () => {
  it("da lo que hay que guardar", () => {
    const resultado = anadirPareja(
      ARBOL,
      { personaId: idDe("Juan"), elegidaId: idDe("Marta"), entrada: { tipo: "casados", inicio: "", fin: "" } },
      HOY,
    );

    expect(resultado).toEqual({
      ok: true,
      datos: { personaAId: idDe("Juan"), personaBId: idDe("Marta"), tipo: "casados", inicio: null, fin: null },
    });
  });
});

const alta = (inicio: string, fin: string) =>
  anadirPareja(ARBOL, { personaId: idDe("Juan"), elegidaId: idDe("Marta"), entrada: { tipo: "casados", inicio, fin } }, HOY);

describe("anadirPareja: las fechas de la relación", () => {
  it.each(["1890", "1890-05", "1890-05-12"])("conserva la precisión de «%s», en cualquiera de las dos", (fecha) => {
    expect(alta(fecha, "")).toMatchObject({ datos: { inicio: fecha, fin: null } });
    expect(alta("", fecha)).toMatchObject({ datos: { inicio: null, fin: fecha } });
  });
});

describe("anadirPareja: espacios en las fechas", () => {
  it("las recorta, y una con solo espacios queda vacía", () => {
    expect(alta(" 1890 ", "   ")).toMatchObject({ datos: { inicio: "1890", fin: null } });
  });
});

describe("anadirPareja: no modifica lo que recibe", () => {
  it("deja el árbol como estaba", () => {
    const copia = structuredClone(ARBOL);

    alta("1890", "1900");

    expect(ARBOL).toEqual(copia);
  });
});

describe("anadirPareja: un rechazo que no nombra a nadie", () => {
  it("solo lleva los errores", () => {
    expect(alta("1890-13", "")).toStrictEqual({ ok: false, motivo: "datos_no_validos", errores: { inicio: "no_valida" } });
  });
});

const pedir = (personaId: PersonaId | null, elegidaId: PersonaId | null | undefined) =>
  anadirPareja(ARBOL, { personaId, elegidaId, entrada: { tipo: "", inicio: "ayer", fin: "" } }, HOY);

describe("anadirPareja: una ficha que no está en el árbol, lo primero de todo (RF-28, RF-33 y RF-36)", () => {
  it.each([
    ["la abierta, con nadie elegido", idDe("Nadie"), undefined],
    ["la abierta, con un id mal formado", null, idDe("Marta")],
    ["las dos", idDe("Nadie"), idDe("Otra")],
    ["las dos, la misma", idDe("Nadie"), idDe("Nadie")],
  ])("si falta %s, solo se dice que la ficha no está disponible", (_caso, personaId, elegidaId) => {
    expect(pedir(personaId, elegidaId)).toStrictEqual({ ok: false, motivo: "ficha_no_disponible" });
  });

  it.each([idDe("Nadie"), null])("si la que falta es la elegida (%s), se distingue", (elegidaId) => {
    expect(pedir(idDe("Juan"), elegidaId)).toStrictEqual({ ok: false, motivo: "persona_no_disponible" });
  });
});

const YA_PAREJA: ArbolConParejas = {
  ...ARBOL,
  parejas: [{ id: PAREJA, personaAId: idDe("Juan"), personaBId: idDe("Marta"), tipo: "casados", inicio: null, fin: null }],
};

describe("cambiarPareja: una pareja que ya no existe (RF-23 y RF-33)", () => {
  it.each([PAREJA_QUITADA, null])("es el único motivo, aunque las fechas también fallen (%s)", (parejaId) => {
    const entrada = { tipo: "", inicio: "1890-13", fin: "" };

    expect(cambiarPareja(YA_PAREJA, { personaId: idDe("Juan"), parejaId, entrada }, HOY)).toEqual({
      ok: false,
      motivo: "pareja_no_disponible",
    });
  });
});

describe("cambiarPareja: la ficha abierta ya no existe (RF-36)", () => {
  it("se informa de la ficha, aunque tampoco exista la pareja", () => {
    const entrada = { tipo: "casados", inicio: "", fin: "" };

    expect(cambiarPareja(ARBOL, { personaId: idDe("Nadie"), parejaId: PAREJA, entrada }, HOY)).toEqual({
      ok: false,
      motivo: "ficha_no_disponible",
    });
  });
});

const quitarAMarta = (arbol: ArbolConParejas, personaId = idDe("Juan"), parejaId: ParejaId | null = PAREJA) =>
  quitarPareja(arbol, { personaId, parejaId, otraId: idDe("Marta") });

describe("quitarPareja", () => {
  it("dice qué pareja se borra, sin tocar nada más (RF-21)", () => {
    const copia = structuredClone(YA_PAREJA);

    expect(quitarAMarta(YA_PAREJA)).toStrictEqual({ ok: true, datos: { id: PAREJA } });
    expect(YA_PAREJA).toEqual(copia);
  });
});

describe("quitarPareja: una pareja que ya no está (RF-22, RF-36 y RF-39)", () => {
  it("si las dos personas no han vuelto a ser pareja, no hay nada que borrar ni error", () => {
    expect(quitarAMarta(ARBOL)).toStrictEqual({ ok: true });
  });
});

const VUELTA_A_CREAR: ArbolConParejas = {
  ...YA_PAREJA,
  parejas: [{ ...YA_PAREJA.parejas[0]!, id: PAREJA_QUITADA, personaAId: idDe("Marta"), personaBId: idDe("Juan") }],
};

describe("quitarPareja: quitada y vuelta a crear", () => {
  it.each([PAREJA, null])("la nueva no se toca y la de antes ya no existe, con %s (RF-39)", (parejaId) => {
    expect(quitarAMarta(VUELTA_A_CREAR, idDe("Juan"), parejaId)).toStrictEqual({ ok: false, motivo: "pareja_no_disponible" });
  });
});

describe("quitarPareja: la ficha abierta ya no existe (RF-36)", () => {
  it.each([idDe("Nadie"), null])("no se borra nada (%s)", (personaId) => {
    expect(quitarPareja(YA_PAREJA, { personaId, parejaId: PAREJA, otraId: idDe("Marta") })).toStrictEqual({
      ok: false,
      motivo: "ficha_no_disponible",
    });
  });
});
