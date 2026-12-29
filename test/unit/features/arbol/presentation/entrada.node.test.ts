import { describe, expect, it } from "vitest";
import { leerEntradaPersona } from "@/features/arbol/presentation/entrada";

function formulario(campos: Record<string, string | Blob>): FormData {
  const datos = new FormData();
  for (const [campo, valor] of Object.entries(campos)) datos.set(campo, valor);
  return datos;
}

describe("leerEntradaPersona", () => {
  it("lee los cuatro campos tal como llegan", () => {
    const datos = formulario({ nombre: " Ana ", apellidos: "Robles Vega", nacimiento: "1867", defuncion: "1940" });

    expect(leerEntradaPersona(datos)).toEqual({ nombre: " Ana ", apellidos: "Robles Vega", nacimiento: "1867", defuncion: "1940" });
  });
});

describe("leerEntradaPersona con datos que no son de fiar", () => {
  const VACIA = { nombre: "", apellidos: "", nacimiento: "", defuncion: "" };

  it("trata como vacío lo que falta o es un fichero", () => {
    const datos = formulario({ nombre: new Blob(["Ana"]) });

    expect(leerEntradaPersona(datos)).toEqual(VACIA);
  });

  it.each([undefined, null, "Ana", { nombre: "Ana" }])("trata como vacío un envío que no es un formulario: %o", (datos) => {
    expect(leerEntradaPersona(datos)).toEqual(VACIA);
  });
});
