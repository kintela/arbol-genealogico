import { puedeEditarFichas } from "../domain/acceso";
import { abrirFicha } from "./abrirFicha";
import { pantallaDenegada } from "./denegado";
import { FichaNoDisponible } from "./FichaNoDisponible";
import { FormularioPersona } from "./FormularioPersona";
import { SoloConsulta } from "./SoloConsulta";

export async function SeccionEdicion({ arbolId, id }: { arbolId: string; id: string }) {
  const abierta = await abrirFicha(arbolId, id);
  if (!abierta.ok) return pantallaDenegada(abierta, `/arboles/${arbolId}/personas/${id}/editar`);
  const { ficha } = abierta;
  if (!puedeEditarFichas(abierta.rol)) return <SoloConsulta arbolId={abierta.arbolId} />;
  if (!ficha) return <FichaNoDisponible arbolId={abierta.arbolId} />;
  // La key sale de los datos: si han cambiado, el formulario que Next conservaba oculto se monta de nuevo
  return <FormularioPersona key={JSON.stringify(ficha.persona)} arbolId={abierta.arbolId} persona={ficha.persona} />;
}
