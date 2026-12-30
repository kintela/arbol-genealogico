import Link from "next/link";
import { RUTA_DE_MIS_ARBOLES } from "./rutas";
import { ARBOL_NO_DISPONIBLE } from "./textos";

/** La misma respuesta si el árbol es ajeno o no existe: no se dice nada de él (RF-26). */
export function ArbolNoDisponible() {
  return (
    <section className="flex flex-col items-start gap-4">
      <p role="alert">{ARBOL_NO_DISPONIBLE}</p>
      <Link href={RUTA_DE_MIS_ARBOLES} className="underline underline-offset-4">
        Volver a Mis árboles
      </Link>
    </section>
  );
}
