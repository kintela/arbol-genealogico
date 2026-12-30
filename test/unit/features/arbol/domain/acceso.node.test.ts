import { describe, expect, it } from "vitest";
import { leerRol, puedeEditarFichas, puedeRenombrar } from "@/features/arbol/domain/acceso";

describe("qué permite cada rol (RF-22 a RF-24, RF-39)", () => {
  it.each([
    ["propietario", true, true],
    ["editor", true, false],
    ["lector", false, false],
  ] as const)("%s: editar fichas %s, cambiar el nombre %s", (rol, edita, renombra) => {
    expect([puedeEditarFichas(rol), puedeRenombrar(rol)]).toEqual([edita, renombra]);
  });

  it("un rol desconocido no se lee y no permite nada", () => {
    const rol = leerRol("administrador");

    expect(rol).toBeNull();
    expect([puedeEditarFichas(rol), puedeRenombrar(rol)]).toEqual([false, false]);
  });

  it.each(["propietario", "editor", "lector"])("lee el rol %s", (texto) => {
    expect(leerRol(texto)).toBe(texto);
  });
});
