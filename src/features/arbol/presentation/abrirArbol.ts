import { io } from "next/cache";
import { trail } from "@/shared/observability/track";
import { listarPersonas } from "../composition";
import { leerArbolId } from "../domain/arbol-id";

/** Lee el árbol que se abre, con su rastro. El id vuelve tipado solo si el árbol está disponible. */
export async function abrirArbol(texto: string) {
  await io(); // el rastro es de una petición, no del prerenderizado del build
  trail("arbol", "Abrir árbol");
  const arbolId = leerArbolId(texto);
  const resultado = await listarPersonas(arbolId);
  return resultado.ok ? { ...resultado, arbolId: arbolId! } : resultado;
}
