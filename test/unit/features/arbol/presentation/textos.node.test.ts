import { describe, expect, it } from "vitest";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import { formatearAnios, formatearFecha, mensajeDeRechazo, mensajeDeVinculoIncompatible, mensajesDeErrores } from "@/features/arbol/presentation/textos";

const fecha = (texto: string) => texto as FechaParcial;

describe("formatearFecha", () => {
  it("muestra una fecha completa con día, mes y año", () => {
    expect(formatearFecha(fecha("1867-03-12"))).toBe("12 de marzo de 1867");
  });
});

describe("formatearFecha sin completar lo que falta", () => {
  it.each([
    ["1867-03", "marzo de 1867"],
    ["1867", "1867"],
    ["1900-12-01", "1 de diciembre de 1900"],
    ["0001-01", "enero de 1"],
  ])("%s se muestra como «%s»", (texto, esperado) => {
    expect(formatearFecha(fecha(texto))).toBe(esperado);
  });
});

describe("formatearAnios", () => {
  it("muestra los dos años", () => {
    expect(formatearAnios({ nacimiento: fecha("1867-03"), defuncion: fecha("1940") })).toBe("1867–1940");
  });
});

describe("formatearAnios cuando falta alguno", () => {
  it.each([
    ["1867-03-12", null, "n. 1867"],
    [null, "1940", "† 1940"],
    [null, null, ""],
  ])("nacimiento %s y defunción %s se muestran como «%s»", (nacimiento, defuncion, esperado) => {
    const persona = { nacimiento: nacimiento === null ? null : fecha(nacimiento), defuncion: defuncion === null ? null : fecha(defuncion) };

    expect(formatearAnios(persona)).toBe(esperado);
  });
});

describe("mensajesDeErrores", () => {
  it("da un mensaje por campo, con su nombre", () => {
    expect(mensajesDeErrores({ nombre: "obligatorio", nacimiento: "no_valida", defuncion: "futura" })).toEqual({
      nombre: "El nombre es obligatorio.",
      nacimiento: "La fecha de nacimiento no es válida. Usa AAAA, AAAA-MM o AAAA-MM-DD.",
      defuncion: "La fecha de defunción no puede ser posterior a hoy.",
    });
  });
});

describe("mensajesDeErrores con el resto de motivos", () => {
  it.each([
    [{ nombre: "demasiado_largo" }, "El nombre no puede superar los 100 caracteres."],
    [{ apellidos: "demasiado_largo" }, "Los apellidos no pueden superar los 100 caracteres."],
    [{ nacimiento: "futura" }, "La fecha de nacimiento no puede ser posterior a hoy."],
    [{ defuncion: "no_valida" }, "La fecha de defunción no es válida. Usa AAAA, AAAA-MM o AAAA-MM-DD."],
    [{ defuncion: "anterior_al_nacimiento" }, "La fecha de defunción no puede ser anterior a la de nacimiento."],
  ] as const)("%o", (errores, esperado) => {
    expect(Object.values(mensajesDeErrores(errores))).toEqual([esperado]);
  });
});

describe("mensajeDeRechazo", () => {
  it("nombra al progenitor que ya no está disponible", () => {
    expect(mensajeDeRechazo("progenitor_no_disponible", "Luis Robles Mar")).toBe("Luis Robles Mar ya no está disponible.");
  });
});

describe("mensajeDeRechazo del resto de motivos", () => {
  it.each([
    ["limite_de_fichas", "El árbol ya tiene 500 fichas, que es el límite. No se pueden crear más."],
    ["ficha_no_disponible", "Esta ficha ya no está disponible."],
    ["uno_mismo", "Una persona no puede ser su propio progenitor."],
    ["vinculo_repetido", "Esa persona ya consta como progenitor."],
    ["maximo_progenitores", "Ya tiene 2 progenitores. Quita uno antes de añadir otro."],
    ["ciclo", "No se puede añadir: esa persona es descendiente y se crearía un ciclo."],
  ] as const)("%s", (motivo, esperado) => {
    expect(mensajeDeRechazo(motivo)).toBe(esperado);
  });
});

describe("mensajeDeRechazo por los 12 años", () => {
  it("nombra al progenitor y al hijo", () => {
    expect(mensajeDeRechazo("edad_minima", "Luis Robles Mar", "Ana Robles Vega")).toBe(
      "No se puede añadir: Luis Robles Mar tiene que ser al menos 12 años mayor que Ana Robles Vega.",
    );
  });
});

describe("mensajeDeRechazo por una pareja que quedaría en línea", () => {
  it("si no se sabe quiénes son, no nombra a nadie", () => {
    expect(mensajeDeRechazo("pareja_parentesco")).toBe(
      "No se puede añadir: dos personas son pareja y quedarían como ascendiente y descendiente.",
    );
  });
});

describe("mensajeDeVinculoIncompatible", () => {
  it("nombra al progenitor y al hijo del vínculo que no encaja (RF-35)", () => {
    const vinculo = { progenitor: { nombre: "Luis", apellidos: "Robles Mar" }, hijo: { nombre: "Ana", apellidos: "Robles Vega" } };

    expect(mensajeDeVinculoIncompatible(vinculo)).toBe(
      "La fecha de nacimiento no encaja: Luis Robles Mar tiene que ser al menos 12 años mayor que Ana Robles Vega.",
    );
  });
});

describe("mensajes de las fechas que no encajan con una pareja (004: RF-19 y RF-38)", () => {
  const marta = { nombre: "Marta", apellidos: "Gil Sanz" };

  it.each([
    [{ nacimiento: "tras_inicio" }, "La fecha de nacimiento no encaja: es posterior al inicio de la relación con Marta Gil Sanz."],
    [{ nacimiento: "tras_fin" }, "La fecha de nacimiento no encaja: es posterior al fin de la relación con Marta Gil Sanz."],
    [{ nacimiento: "tras_morir_pareja" }, "La fecha de nacimiento no encaja: es posterior a la defunción de Marta Gil Sanz, su pareja."],
    [{ defuncion: "antes_del_inicio" }, "La fecha de defunción no encaja: es anterior al inicio de la relación con Marta Gil Sanz."],
    [{ defuncion: "antes_del_fin" }, "La fecha de defunción no encaja: es anterior al fin de la relación con Marta Gil Sanz."],
    [{ defuncion: "antes_de_nacer_pareja" }, "La fecha de defunción no encaja: es anterior al nacimiento de Marta Gil Sanz, su pareja."],
  ] as const)("%o", (errores, esperado) => {
    expect(Object.values(mensajesDeErrores(errores, { nacimiento: marta, defuncion: marta }))).toEqual([esperado]);
  });

  it("si no se sabe quién es, dice «la otra persona»", () => {
    expect(mensajesDeErrores({ nacimiento: "tras_inicio" }).nacimiento).toBe(
      "La fecha de nacimiento no encaja: es posterior al inicio de la relación con la otra persona.",
    );
  });
});
