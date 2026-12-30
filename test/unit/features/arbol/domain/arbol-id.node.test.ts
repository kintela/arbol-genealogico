import { describe, expect, it } from "vitest";
import { leerArbolId } from "@/features/arbol/domain/arbol-id";

const UUID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

describe("leerArbolId", () => {
  it("lee un UUID", () => {
    expect(leerArbolId(UUID)).toBe(UUID);
  });

  it("lo pasa a minúsculas", () => {
    expect(leerArbolId(UUID.toUpperCase())).toBe(UUID);
  });

  it.each(["", "mi-arbol", `${UUID}0`, `x${UUID}`])("«%s» no es un id", (texto) => {
    expect(leerArbolId(texto)).toBeNull();
  });
});
