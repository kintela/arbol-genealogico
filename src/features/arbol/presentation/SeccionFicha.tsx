import { trackBusinessMetric } from "@/shared/observability/track";
import { puedeEditarFichas } from "../domain/acceso";
import { abrirFicha } from "./abrirFicha";
import { pantallaDenegada } from "./denegado";
import { Ficha } from "./Ficha";
import { FichaNoDisponible } from "./FichaNoDisponible";

export async function SeccionFicha({ arbolId, id }: { arbolId: string; id: string }) {
  const abierta = await abrirFicha(arbolId, id);
  if (!abierta.ok) return pantallaDenegada(abierta, `/arboles/${arbolId}/personas/${id}`);
  if (!abierta.ficha) return <FichaNoDisponible arbolId={abierta.arbolId} />;
  trackBusinessMetric("arbol.ficha_abierta", 1);
  return <Ficha arbolId={abierta.arbolId} ficha={abierta.ficha} puedeEditar={puedeEditarFichas(abierta.rol)} />;
}
