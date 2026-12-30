import { leerPersonaId, type PersonaId } from "@/features/arbol/domain/persona-id";

const DIGITOS_POR_LETRA = 4;
const LARGO = 32;

/**
 * Un UUID fijo por nombre, para que los tests sigan hablando de «ana» y de «luis».
 * Conserva el orden alfabético de los nombres, que desempata en algunos listados.
 */
export function idDe(nombre: string): PersonaId {
  const hex = Array.from(nombre, (letra) => letra.charCodeAt(0).toString(16).padStart(DIGITOS_POR_LETRA, "0")).join("");
  const relleno = hex.padEnd(LARGO, "0");
  const uuid = relleno.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
  const id = leerPersonaId(uuid);
  if (!id) throw new Error(`«${nombre}» no cabe en un UUID`);
  return id;
}
