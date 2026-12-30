import { describe, expect, expectTypeOf, it } from "vitest";
import { type Email, validarEmail } from "@/features/auth/domain/email";

describe("validarEmail", () => {
  it("normaliza quitando los espacios de los extremos y las mayúsculas", () => {
    expect(validarEmail(" Ana@Example.com ")).toEqual({ ok: true, email: "ana@example.com" });
  });
});

describe("validarEmail con un subdominio", () => {
  it("lo admite", () => {
    expect(validarEmail("ana@correo.example.com")).toEqual({ ok: true, email: "ana@correo.example.com" });
  });
});

describe("validarEmail con un email que no sirve (RF-2)", () => {
  it.each(["", "   "])("indica que falta con %j", (texto) => {
    expect(validarEmail(texto)).toEqual({ ok: false, motivo: "falta" });
  });
});

describe("validarEmail con un formato no válido (RF-2)", () => {
  it.each(["eva@", "ana", "@example.com", "ana@example", "ana@.com", "ana@example..com", "ana@@example.com", "a na@example.com", "ana@exa mple.com", "ana@example.com otro"])(
    "rechaza %j",
    (texto) => {
      expect(validarEmail(texto)).toEqual({ ok: false, motivo: "no_valido" });
    },
  );
});

describe("Email", () => {
  it("no admite un string sin validar", () => {
    expectTypeOf<string>().not.toExtend<Email>();
  });
});
