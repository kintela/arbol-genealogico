import type { Rol } from "@/features/arbol/domain/acceso";
import { ARBOL_VACIO, type Arbol, type Filiacion } from "@/features/arbol/domain/arbol";
import { leerArbolId } from "@/features/arbol/domain/arbol-id";
import type { ResumenArbol } from "@/features/arbol/domain/arboles";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import type { EntradaPersona, Persona } from "@/features/arbol/domain/persona";
import type { Almacen } from "@/features/arbol/infrastructure/in-memory-arbol-repository";
import { idDe } from "../../../../utils/persona-id";

export const HOY = "2026-12-28" as FechaParcial;
export const ARBOL = leerArbolId("00000000-0000-4000-8000-0000000000a1")!;
export const OTRO_ARBOL = leerArbolId("00000000-0000-4000-8000-0000000000b2")!;

export function entrada(cambios: Partial<EntradaPersona> = {}): EntradaPersona {
  return { nombre: "Ana", apellidos: "", nacimiento: "", defuncion: "", ...cambios };
}

export function persona(id: string): Persona {
  return { id: idDe(id), nombre: id, apellidos: "", nacimiento: null, defuncion: null };
}

export function arbolDe(ids: readonly string[], ...filiaciones: Filiacion[]): Arbol {
  return { personas: ids.map((id) => persona(id)), filiaciones };
}

/** Un árbol como sale en «Mis árboles». */
export function resumen(nombre: string, rol: Rol, creadoEn = "2026-12-29T10:00:00+00:00"): ResumenArbol {
  return { id: ARBOL, nombre, rol, creadoEn };
}

/** Lo que guarda el repositorio en memoria: un árbol, visto por su Propietario con la sesión abierta. */
export function almacenDe(arbol: Arbol = ARBOL_VACIO, cambios: Partial<Almacen> = {}): Almacen {
  return { id: ARBOL, sesion: true, nombre: "Familia Robles", rol: "propietario", arbol, ...cambios };
}
