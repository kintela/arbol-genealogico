import { describe, expect, it } from "vitest";
import type { FichaPropuesta } from "../../../../scripts/importar-excel/fichas.ts";
import { proponerCortes } from "../../../../scripts/importar-excel/proponer-cortes.ts";

// Todos los nombres son inventados
const persona = (orden: number, nombre: string, apellidos = ""): FichaPropuesta => ({
  ref: `F${orden}`,
  posicion: "A1",
  nombre,
  apellidos,
  nacimiento: null,
  defuncion: null,
});

// Lo que ya se sabe: apellidos escritos en otras fichas y nombres de pila
const CONOCIDAS = [
  persona(1, "Juan", "Robles Mar"),
  persona(2, "Marta", "Gil-Sol de la Peña"),
  persona(3, "José", "Sol Vega"),
];

const corte = (nombre: string, otras: readonly FichaPropuesta[] = []) => {
  const propuesta = proponerCortes([...CONOCIDAS, ...otras, persona(9, nombre)]).get("F9");
  return propuesta ? [propuesta.nombre, propuesta.apellidos] : null;
};

describe("corte propuesto por los apellidos conocidos", () => {
  it("desde el primer apellido conocido hasta el final, sin cambiar cómo está escrito", () => {
    expect(corte("PEDRO RÓBLES Luz")).toEqual(["PEDRO", "RÓBLES Luz"]);
  });

  it("las partículas van con su apellido y el guion no lleva espacios", () => {
    expect(corte("Ana Gil - Sol de la Peña")).toEqual(["Ana", "Gil-Sol de la Peña"]);
  });

  it("un nombre compuesto se queda en el nombre, aunque su segunda parte conste como apellido", () => {
    const malPartida = persona(4, "Rosa", "José Vega");
    expect(corte("Luis José Robles Mar", [malPartida])).toEqual(["Luis José", "Robles Mar"]);
  });

  it("sin ningún apellido conocido no se propone", () => {
    expect(corte("Pedro Luz Paz")).toBeNull();
  });

  it("si solo se conoce el último y delante no hay un nombre de pila, no se propone", () => {
    expect(corte("Pedro Luz Robles")).toBeNull();
    expect(corte("Pedro José Robles")).toEqual(["Pedro José", "Robles"]);
  });

  it("no toca a quien ya tiene apellidos ni a quien es una sola palabra", () => {
    expect(proponerCortes([...CONOCIDAS, persona(9, "Robles"), persona(8, "Ana Mar", "Vega")]).size).toBe(0);
  });
});
