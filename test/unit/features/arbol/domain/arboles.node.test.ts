import { describe, expect, it } from "vitest";
import { contarPropios, ordenarArboles, puedeCrearArbol, type ResumenArbol } from "@/features/arbol/domain/arboles";
import type { Rol } from "@/features/arbol/domain/acceso";
import { resumen } from "../application/datos";

const nombres = (arboles: readonly ResumenArbol[]) => arboles.map((arbol) => arbol.nombre);

describe("límite de árboles propios (RF-14 a RF-16, RF-18)", () => {
  it.each([
    [0, 1, true],
    [1, 1, false],
    [1, 2, true],
    [2, 1, false],
  ])("con %i propios y límite %i: %s", (propios, limite, puede) => {
    expect(puedeCrearArbol({ propios, limite })).toBe(puede);
  });

  it("ser Editor o Lector no cuenta", () => {
    const roles: Rol[] = ["propietario", "editor", "lector"];

    expect(contarPropios(roles.map((rol) => resumen(rol, rol)))).toBe(1);
  });
});

describe("orden de «Mis árboles» (RF-17)", () => {
  it("los propios van primero, y cada grupo por orden alfabético", () => {
    const arboles = [resumen("Familia Robles", "lector"), resumen("Familia Álvarez", "editor"), resumen("Familia Mar", "propietario")];

    expect(nombres(ordenarArboles(arboles))).toEqual(["Familia Mar", "Familia Álvarez", "Familia Robles"]);
  });

  it("no distingue mayúsculas ni tildes, y a igualdad va primero el creado antes", () => {
    const despues = resumen("familia alvarez", "lector", "2026-12-30T10:00:00+00:00");
    const antes = resumen("Familia Álvarez", "lector", "2026-12-29T10:00:00+00:00");
    const arboles = [despues, antes];

    expect(ordenarArboles(arboles)).toEqual([antes, despues]);
    expect(ordenarArboles([antes, despues])).toEqual([antes, despues]);
    expect(arboles).toEqual([despues, antes]);
  });
});
