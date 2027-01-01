// Las filas de Supabase convertidas en los tipos del dominio. Lo que no pasa sus comprobaciones no se ha podido
// guardar por las reglas de la base de datos: es un fallo nuestro (plan 002, 1.6).
import { BusinessError } from "@/shared/observability/errors";
import { leerRol, type Rol } from "../domain/acceso";
import type { Filiacion } from "../domain/arbol";
import { leerArbolId, type ArbolId } from "../domain/arbol-id";
import { esFechaParcial, type FechaParcial } from "../domain/fecha-parcial";
import { leerTipoDePareja, type Pareja } from "../domain/pareja";
import { leerParejaId } from "../domain/pareja-id";
import type { Persona } from "../domain/persona";
import { leerPersonaId, type PersonaId } from "../domain/persona-id";

type FilaPersona = Readonly<Record<"id" | "nombre" | "apellidos", string> & Record<"nacimiento" | "defuncion", string | null>>;

/** El mensaje dice qué columna falla, nunca su valor. */
function exigir<T>(valor: T | null, columna: string): T {
  if (valor === null) throw new BusinessError("arbol.datos_corruptos", `Valor no válido en ${columna}`);
  return valor;
}

export const aArbolId = (texto: string): ArbolId => exigir(leerArbolId(texto), "arboles.id");

const aPersonaId = (texto: string): PersonaId => exigir(leerPersonaId(texto), "el id de una persona");

function aFecha(texto: string | null, columna: string): FechaParcial | null {
  if (texto === null) return null;
  return exigir(esFechaParcial(texto) ? texto : null, columna);
}

export function aPersona({ id, nombre, apellidos, nacimiento, defuncion }: FilaPersona): Persona {
  return {
    id: aPersonaId(id),
    nombre,
    apellidos,
    nacimiento: aFecha(nacimiento, "personas.nacimiento"),
    defuncion: aFecha(defuncion, "personas.defuncion"),
  };
}

export function aFiliacion({ hijo_id, progenitor_id }: Readonly<Record<"hijo_id" | "progenitor_id", string>>): Filiacion {
  return { hijoId: aPersonaId(hijo_id), progenitorId: aPersonaId(progenitor_id) };
}

type FilaPareja = Readonly<Record<"id" | "persona_a_id" | "persona_b_id" | "tipo", string> & Record<"inicio" | "fin", string | null>>;

/** `personas` son las del mismo árbol: una pareja no puede unir a nadie que no esté en él. */
export function aPareja({ id, persona_a_id, persona_b_id, tipo, inicio, fin }: FilaPareja, personas: readonly Persona[]): Pareja {
  const enElArbol = (texto: string) => exigir(personas.find((persona) => persona.id === texto)?.id ?? null, "parejas.persona");
  return {
    id: exigir(leerParejaId(id), "parejas.id"),
    personaAId: enElArbol(persona_a_id),
    personaBId: enElArbol(persona_b_id),
    tipo: exigir(leerTipoDePareja(tipo), "parejas.tipo"),
    inicio: aFecha(inicio, "parejas.inicio"),
    fin: aFecha(fin, "parejas.fin"),
  };
}

/** El rol de quien pregunta: RLS solo devuelve su fila de `miembros`. Si no lo conocemos, `null`. */
export function aRol(miembros: readonly { readonly rol: string }[]): Rol | null {
  return leerRol(miembros[0]?.rol ?? "");
}
