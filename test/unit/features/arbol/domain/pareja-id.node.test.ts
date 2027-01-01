import { describe, expect, it } from "vitest";
import { leerParejaId } from "@/features/arbol/domain/pareja-id";

const ID = "3f2b8c1a-9d4e-4f7a-b6c5-0a1b2c3d4e5f";

describe("leerParejaId", () => {
  it("acepta un UUID", () => {
    expect(leerParejaId(ID)).toBe(ID);
  });
});

describe("leerParejaId: un mismo id escrito de otra forma", () => {
  it("lo pasa a minúsculas", () => {
    expect(leerParejaId(ID.toUpperCase())).toBe(ID);
  });
});

describe("leerParejaId: lo que no es un UUID", () => {
  it.each(["", "boda", `x${ID}`, `${ID}0`, ID.replaceAll("-", ""), ID.replace("f", "g")])("no lee «%s»", (texto) => {
    expect(leerParejaId(texto)).toBeNull();
  });
});
