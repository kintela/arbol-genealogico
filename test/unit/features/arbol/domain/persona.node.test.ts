import { describe, expect, it } from "vitest";
import { fechaEnMadrid, type FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import { nacimientoValido, validarPersona, type EntradaPersona } from "@/features/arbol/domain/persona";

const HOY = "2026-12-28" as FechaParcial;

function validar(entrada: Partial<EntradaPersona>) {
  return validarPersona({ nombre: "Ana", apellidos: "", nacimiento: "", defuncion: "", ...entrada }, HOY);
}

describe("validarPersona: datos que se guardan", () => {
  it("admite solo el nombre", () => {
    expect(validar({})).toEqual({ ok: true, datos: { nombre: "Ana", apellidos: "", nacimiento: null, defuncion: null } });
  });

  it("quita los espacios de los extremos de todos los campos", () => {
    const resultado = validar({ nombre: " Ana ", apellidos: " Ruiz ", nacimiento: " 1867 ", defuncion: "   " });
    expect(resultado).toEqual({ ok: true, datos: { nombre: "Ana", apellidos: "Ruiz", nacimiento: "1867", defuncion: null } });
  });
});

describe("validarPersona: nombre y apellidos", () => {
  it.each(["", "   "])("exige el nombre («%s»)", (nombre) => {
    expect(validar({ nombre })).toEqual({ ok: false, errores: { nombre: "obligatorio" } });
  });

  it("admite 100 caracteres en el nombre y en los apellidos", () => {
    expect(validar({ nombre: "a".repeat(100), apellidos: "b".repeat(100) }).ok).toBe(true);
  });

  it.each(["nombre", "apellidos"] as const)("rechaza 101 caracteres en %s", (campo) => {
    expect(validar({ [campo]: "a".repeat(101) })).toEqual({ ok: false, errores: { [campo]: "demasiado_largo" } });
  });

  // RF-52: un emoji simple cuenta 1, aunque en JavaScript ocupe 2 unidades
  it.each(["nombre", "apellidos"] as const)("cuenta puntos de código en %s: 100 emojis caben y 101 no", (campo) => {
    expect(validar({ [campo]: "🌳".repeat(100) }).ok).toBe(true);
    expect(validar({ [campo]: "🌳".repeat(101) })).toEqual({ ok: false, errores: { [campo]: "demasiado_largo" } });
  });
});

describe("validarPersona: fechas", () => {
  it.each(["1867-13", "1867-02-29", "0000", "marzo 1867"])("rechaza el nacimiento «%s»", (nacimiento) => {
    expect(validar({ nacimiento })).toEqual({ ok: false, errores: { nacimiento: "no_valida" } });
  });

  it.each(["1868-02-29", "0001"])("admite el nacimiento «%s»", (nacimiento) => {
    expect(validar({ nacimiento }).ok).toBe(true);
  });

  it("rechaza una defunción que no es una fecha", () => {
    expect(validar({ defuncion: "1867-13" })).toEqual({ ok: false, errores: { defuncion: "no_valida" } });
  });
});

describe("validarPersona: fechas futuras", () => {
  it.each([
    ["nacimiento", "2027"],
    ["nacimiento", "2026-12-29"],
    ["defuncion", "2027-01"],
  ])("rechaza %s «%s»", (campo, texto) => {
    expect(validar({ [campo]: texto })).toEqual({ ok: false, errores: { [campo]: "futura" } });
  });

  it.each(["2026", "2026-12", "2026-12-28"])("admite el nacimiento «%s», que incluye hoy", (nacimiento) => {
    expect(validar({ nacimiento }).ok).toBe(true);
  });

  it("toma como hoy la fecha que recibe: en Madrid ya es el día 29", () => {
    const hoy = fechaEnMadrid(new Date("2026-12-28T23:30:00Z"));

    expect(validarPersona({ nombre: "Ana", apellidos: "", nacimiento: "2026-12-29", defuncion: "" }, hoy).ok).toBe(true);
  });
});

describe("validarPersona: defunción anterior al nacimiento", () => {
  it.each([
    ["1867", "1866"],
    ["1867-03", "1867-02"],
  ])("con nacimiento %s rechaza la defunción %s", (nacimiento, defuncion) => {
    expect(validar({ nacimiento, defuncion })).toEqual({ ok: false, errores: { defuncion: "anterior_al_nacimiento" } });
  });

  it.each([
    ["1867", "1867"],
    ["1867-03-12", "1867"],
    ["1867-03-12", "1867-03-12"],
  ])("con nacimiento %s admite la defunción %s", (nacimiento, defuncion) => {
    expect(validar({ nacimiento, defuncion }).ok).toBe(true);
  });
});

describe("validarPersona: varios errores", () => {
  it("devuelve a la vez los errores de todos los campos", () => {
    expect(validar({ nombre: "", nacimiento: "1867-13", defuncion: "2027" })).toEqual({
      ok: false,
      errores: { nombre: "obligatorio", nacimiento: "no_valida", defuncion: "futura" },
    });
  });

  it.each([
    ["no válida antes que la comparación", "1950", "marzo 1867", "no_valida"],
    ["futura antes que anterior al nacimiento", "2028", "2027", "futura"],
  ])("da un solo motivo en la defunción: %s", (_caso, nacimiento, defuncion, motivo) => {
    expect(validar({ nacimiento, defuncion })).toMatchObject({ errores: { defuncion: motivo } });
  });

  it("no compara las fechas si el nacimiento no es válido", () => {
    expect(validar({ nacimiento: "1867-13", defuncion: "1800" })).toEqual({ ok: false, errores: { nacimiento: "no_valida" } });
  });

  it("compara las fechas aunque el nacimiento sea futuro, porque es una fecha válida", () => {
    expect(validar({ nacimiento: "2027", defuncion: "1900" })).toEqual({
      ok: false,
      errores: { nacimiento: "futura", defuncion: "anterior_al_nacimiento" },
    });
  });
});

describe("nacimientoValido", () => {
  function nacimiento(texto: string) {
    return nacimientoValido({ nombre: "", apellidos: "", nacimiento: texto, defuncion: "" }, HOY);
  }

  it("devuelve la fecha sin espacios, aunque fallen otros campos", () => {
    expect(nacimiento(" 1867 ")).toBe("1867");
  });

  it.each(["", "marzo 1867", "2027"])("no devuelve fecha con «%s»", (texto) => {
    expect(nacimiento(texto)).toBeNull();
  });
});
