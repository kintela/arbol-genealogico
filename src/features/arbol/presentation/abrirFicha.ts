import { io } from "next/cache";
import { trackBusinessMetric, trail } from "@/shared/observability/track";
import { verFicha } from "../composition";
import { leerArbolId } from "../domain/arbol-id";
import { leerPersonaId } from "../domain/persona-id";

/** Lee la ficha que se abre, para verla o para editarla, con su rastro y el recuento de las que ya no están. */
export async function abrirFicha(arbol: string, persona: string) {
  await io(); // el rastro es de una petición, no del prerenderizado del build
  trail("arbol", "Abrir ficha");
  const arbolId = leerArbolId(arbol);
  const resultado = await verFicha(arbolId, leerPersonaId(persona));
  if (!resultado.ok) return resultado;
  if (!resultado.ficha) trackBusinessMetric("arbol.ficha_no_disponible", 1, { paso: "abrir" });
  return { ...resultado, arbolId: arbolId! };
}
