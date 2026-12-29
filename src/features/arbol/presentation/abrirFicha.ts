import { io } from "next/cache";
import { trackBusinessMetric, trail } from "@/shared/observability/track";
import { verFicha } from "../composition";

/** Lee la ficha que se abre, para verla o para editarla, con su rastro y el recuento de las que ya no están. */
export async function abrirFicha(id: string) {
  await io(); // el rastro es de una petición, no del prerenderizado del build
  trail("arbol", "Abrir ficha");
  const ficha = await verFicha(id);
  if (!ficha) trackBusinessMetric("arbol.ficha_no_disponible", 1, { paso: "abrir" });
  return ficha;
}
