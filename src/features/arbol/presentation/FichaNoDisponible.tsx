import Link from "next/link";
import type { ArbolId } from "../domain/arbol-id";
import { rutaDeArbol, RUTA_DE_MIS_ARBOLES } from "./rutas";
import { mensajeDeRechazo } from "./textos";

/** Sin árbol al que volver, como en un enlace de la versión anterior, se ofrece «Mis árboles». */
export function FichaNoDisponible({ arbolId }: { arbolId?: ArbolId }) {
  return (
    <section className="flex flex-col items-start gap-4">
      <p role="alert">{mensajeDeRechazo("ficha_no_disponible")}</p>
      <Link href={arbolId ? rutaDeArbol(arbolId) : RUTA_DE_MIS_ARBOLES} className="underline underline-offset-4">
        {arbolId ? "Volver a la lista" : "Volver a Mis árboles"}
      </Link>
    </section>
  );
}
