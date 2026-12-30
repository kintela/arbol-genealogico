import { trackFeatureUsed } from "@/shared/observability/track";
import { puedeEditarFichas, puedeRenombrar } from "../domain/acceso";
import { abrirArbol } from "./abrirArbol";
import { pantallaDenegada } from "./denegado";
import { ListaPersonas } from "./ListaPersonas";

export async function SeccionLista({ arbolId }: { arbolId: string }) {
  const arbol = await abrirArbol(arbolId);
  if (!arbol.ok) return pantallaDenegada(arbol, `/arboles/${arbolId}`);
  trackFeatureUsed("arbol", { pantalla: "lista" });
  const { nombre, personas, rol } = arbol;
  return (
    <ListaPersonas
      arbolId={arbol.arbolId}
      nombre={nombre}
      personas={personas}
      puedeEditar={puedeEditarFichas(rol)}
      puedeRenombrar={puedeRenombrar(rol)}
    />
  );
}
