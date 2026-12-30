import Link from "next/link";
import type { ArbolId } from "../domain/arbol-id";
import { rutaDeArbol } from "./rutas";
import { mensajeDeRechazo } from "./textos";

/** Lo que se ve en lugar de una pantalla de edición que el rol no permite (RF-24, RF-39). */
export function SoloConsulta({ arbolId, mensaje = mensajeDeRechazo("sin_permiso") }: { arbolId: ArbolId; mensaje?: string }) {
  return (
    <section className="flex flex-col items-start gap-4">
      <p role="alert">{mensaje}</p>
      <Link href={rutaDeArbol(arbolId)} className="underline underline-offset-4">
        Volver a la lista
      </Link>
    </section>
  );
}
