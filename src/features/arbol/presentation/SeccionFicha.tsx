import { trackBusinessMetric } from "@/shared/observability/track";
import { abrirFicha } from "./abrirFicha";
import { Ficha } from "./Ficha";
import { FichaNoDisponible } from "./FichaNoDisponible";

export async function SeccionFicha({ id }: { id: string }) {
  const ficha = await abrirFicha(id);
  if (!ficha) return <FichaNoDisponible />;
  trackBusinessMetric("arbol.ficha_abierta", 1);
  return <Ficha ficha={ficha} />;
}
