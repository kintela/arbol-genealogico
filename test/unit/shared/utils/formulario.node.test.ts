import { describe, expect, it } from "vitest";
import { leerCampo, leerTexto } from "@/shared/utils/formulario";

describe("leerTexto y leerCampo", () => {
  it("leen el texto tal como llega", () => {
    const datos = new FormData();
    datos.set("nombre", " Ana ");

    expect(leerTexto("p1")).toBe("p1");
    expect(leerCampo(datos, "nombre")).toBe(" Ana ");
  });

  it.each([undefined, null, 7, ["Ana"]])("tratan como vacío lo que no es texto: %o", (valor) => {
    expect(leerTexto(valor)).toBe("");
    expect(leerCampo(valor, "nombre")).toBe("");
  });
});

describe("leerTexto con el carácter nulo", () => {
  it("lo trata como vacío, porque Postgres no lo admite en un texto", () => {
    expect(leerTexto("Ana\u0000Robles")).toBe("");
  });
});
