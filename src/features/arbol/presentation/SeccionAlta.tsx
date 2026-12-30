import { puedeEditarFichas } from "../domain/acceso";
import { abrirArbol } from "./abrirArbol";
import { pantallaDenegada } from "./denegado";
import { FormularioPersona } from "./FormularioPersona";
import { SoloConsulta } from "./SoloConsulta";

export async function SeccionAlta({ arbolId }: { arbolId: string }) {
  const arbol = await abrirArbol(arbolId);
  if (!arbol.ok) return pantallaDenegada(arbol, `/arboles/${arbolId}/personas/nueva`);
  if (!puedeEditarFichas(arbol.rol)) return <SoloConsulta arbolId={arbol.arbolId} />;
  return <FormularioPersona arbolId={arbol.arbolId} />;
}
