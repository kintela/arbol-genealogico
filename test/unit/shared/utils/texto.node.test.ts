import { describe, expect, it } from "vitest";
import { contarCaracteres } from "@/shared/utils/texto";

describe("contarCaracteres", () => {
  it.each([
    ["", 0],
    ["ñ", 1],
    ["🌳", 1],
    ["Ana 🌳", 5],
  ])("«%s» tiene %i", (texto, caracteres) => {
    expect(contarCaracteres(texto)).toBe(caracteres);
  });
});
