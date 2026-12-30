import { describe, expect, it } from "vitest";
import { validarNombreArbol } from "@/features/arbol/domain/nombre-arbol";

describe("validarNombreArbol (RF-13, RF-52)", () => {
  it.each(["", "   "])("«%s» es obligatorio", (texto) => {
    expect(validarNombreArbol(texto)).toEqual({ ok: false, error: "obligatorio" });
  });

  it.each(["a", "a".repeat(100), "😀".repeat(100)])("acepta de 1 a 100 caracteres (%s)", (texto) => {
    expect(validarNombreArbol(texto)).toEqual({ ok: true, nombre: texto });
  });

  it("101 es demasiado largo", () => {
    expect(validarNombreArbol("a".repeat(101))).toEqual({ ok: false, error: "demasiado_largo" });
  });

  it("recorta tabuladores y espacios de no separación", () => {
    expect(validarNombreArbol("\tFamilia Mar\u00A0")).toEqual({ ok: true, nombre: "Familia Mar" });
  });
});
