import { describe, expect, it } from "vitest";
import { leerPersonaId } from "@/features/arbol/domain/persona-id";

const ID = "3f2b8c1a-9d4e-4f7a-b6c5-0a1b2c3d4e5f";

describe("leerPersonaId", () => {
  it("acepta un UUID", () => {
    expect(leerPersonaId(ID)).toBe(ID);
  });
});

describe("leerPersonaId: un mismo id escrito de otra forma", () => {
  it("lo pasa a minúsculas", () => {
    expect(leerPersonaId(ID.toUpperCase())).toBe(ID);
  });
});

describe("leerPersonaId: lo que no es un UUID", () => {
  it.each(["", "ana", `x${ID}`, `${ID}0`, ID.replaceAll("-", ""), ID.replace("f", "g")])("no lee «%s»", (texto) => {
    expect(leerPersonaId(texto)).toBeNull();
  });
});
