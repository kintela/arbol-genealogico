import { puedeRenombrar } from "../domain/acceso";
import { abrirArbol } from "./abrirArbol";
import { pantallaDenegada } from "./denegado";
import { FormularioArbol } from "./FormularioArbol";
import { SoloConsulta } from "./SoloConsulta";
import { SOLO_EL_PROPIETARIO } from "./textos";

export async function SeccionNombre({ arbolId }: { arbolId: string }) {
  const arbol = await abrirArbol(arbolId);
  if (!arbol.ok) return pantallaDenegada(arbol, `/arboles/${arbolId}/nombre`);
  if (!puedeRenombrar(arbol.rol)) return <SoloConsulta arbolId={arbol.arbolId} mensaje={SOLO_EL_PROPIETARIO} />;
  return <FormularioArbol arbol={{ id: arbol.arbolId, nombre: arbol.nombre }} />;
}
