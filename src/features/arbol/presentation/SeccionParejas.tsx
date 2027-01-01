import { io } from "next/cache";
import { verParejas } from "../composition";
import { puedeEditarFichas } from "../domain/acceso";
import { leerArbolId } from "../domain/arbol-id";
import { leerPersonaId } from "../domain/persona-id";
import { pantallaDenegada } from "./denegado";
import { FichaNoDisponible } from "./FichaNoDisponible";
import { Parejas } from "./Parejas";

export async function SeccionParejas({ arbolId, id }: { arbolId: string; id: string }) {
  await io(); // la lectura es de una petición, no del prerenderizado del build
  const idDeArbol = leerArbolId(arbolId);
  const resultado = await verParejas(idDeArbol, leerPersonaId(id));
  if (!resultado.ok) return pantallaDenegada(resultado, `/arboles/${arbolId}/personas/${id}`);
  // Con las parejas leídas, el árbol está disponible: su id es válido
  if (!resultado.ficha) return <FichaNoDisponible arbolId={idDeArbol!} />;
  return <Parejas arbolId={idDeArbol!} {...resultado.ficha} puedeEditar={puedeEditarFichas(resultado.rol)} />;
}
