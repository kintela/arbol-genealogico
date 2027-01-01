import { describe, expect, it } from "vitest";
import { leerTipoDePareja } from "@/features/arbol/domain/pareja";

describe("leerTipoDePareja", () => {
  it.each(["casados", "separados", "pareja_de_hecho", "pareja"])("admite «%s»", (tipo) => {
    expect(leerTipoDePareja(tipo)).toBe(tipo);
  });
});

describe("leerTipoDePareja: lo que no es un tipo", () => {
  it.each(["", "amigos", "Casados"])("no admite «%s»", (texto) => {
    expect(leerTipoDePareja(texto)).toBeNull();
  });
});
