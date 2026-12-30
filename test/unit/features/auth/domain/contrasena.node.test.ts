import { describe, expect, it } from "vitest";
import { validarContrasena } from "@/features/auth/domain/contrasena";

describe("validarContrasena (RF-46)", () => {
  it("indica que falta si está vacía", () => {
    expect(validarContrasena("", "")).toEqual({ ok: false, campo: "contrasena", motivo: "falta" });
  });

  it.each(["a".repeat(7), "🌳".repeat(7)])("es corta con menos de 8 caracteres: %s", (texto) => {
    expect(validarContrasena(texto, texto)).toEqual({ ok: false, campo: "contrasena", motivo: "corta" });
  });

  it.each(["aaaaaaaa", "a".repeat(72), "ñ".repeat(36), "        "])("vale sin exigir tipos de carácter ni recortar: %j", (texto) => {
    expect(validarContrasena(texto, texto)).toEqual({ ok: true, contrasena: texto });
  });

  it.each(["a".repeat(73), "ñ".repeat(37)])("es larga con más de 72 bytes: %s", (texto) => {
    expect(validarContrasena(texto, texto)).toEqual({ ok: false, campo: "contrasena", motivo: "larga" });
  });

  it("si es válida y la repetición es otra, el error va en la repetición", () => {
    expect(validarContrasena("robles-1867", "robles-1876")).toEqual({ ok: false, campo: "repeticion", motivo: "no_coinciden" });
  });

  it("corta y distinta da un solo motivo", () => {
    expect(validarContrasena("robles", "roble")).toEqual({ ok: false, campo: "contrasena", motivo: "corta" });
  });
});
