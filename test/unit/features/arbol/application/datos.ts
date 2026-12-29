import type { Arbol, Filiacion } from "@/features/arbol/domain/arbol";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import type { EntradaPersona, Persona } from "@/features/arbol/domain/persona";

export const HOY = "2026-12-28" as FechaParcial;

export function entrada(cambios: Partial<EntradaPersona> = {}): EntradaPersona {
  return { nombre: "Ana", apellidos: "", nacimiento: "", defuncion: "", ...cambios };
}

export function persona(id: string): Persona {
  return { id, nombre: id, apellidos: "", nacimiento: null, defuncion: null };
}

export function arbolDe(ids: readonly string[], ...filiaciones: Filiacion[]): Arbol {
  return { personas: ids.map((id) => persona(id)), filiaciones };
}
