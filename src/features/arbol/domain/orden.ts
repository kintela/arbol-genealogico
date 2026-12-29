import { primerDia, type FechaParcial } from "./fecha-parcial";
import type { Persona } from "./persona";

const ALFABETICO = new Intl.Collator("es", { sensitivity: "base" });

// Va detrás de cualquier fecha posible
const SIN_NACIMIENTO = "9999-99-99";

function claveDeNacimiento(fecha: FechaParcial | null): string {
  return fecha ? primerDia(fecha) : SIN_NACIMIENTO;
}

function comparar(a: Persona, b: Persona): number {
  return (
    Number(!a.apellidos) - Number(!b.apellidos) ||
    ALFABETICO.compare(a.apellidos, b.apellidos) ||
    ALFABETICO.compare(a.nombre, b.nombre) ||
    claveDeNacimiento(a.nacimiento).localeCompare(claveDeNacimiento(b.nacimiento))
  );
}

/** 
 * Recibe una lista de personas y devuelve otra lista nueva, ordenada como en una guía telefónica: por apellidos, luego por nombre y, si coinciden, primero la nacida antes.
*/
export function ordenarPersonas(personas: readonly Persona[]): readonly Persona[] {
  return [...personas].sort(comparar);
}
