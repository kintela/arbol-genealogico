import Link from "next/link";
import { mensajeDeRechazo } from "./textos";

export function FichaNoDisponible() {
  return (
    <section className="flex flex-col items-start gap-4">
      <p role="alert">{mensajeDeRechazo("ficha_no_disponible")}</p>
      <Link href="/" className="underline underline-offset-4">
        Volver a la lista
      </Link>
    </section>
  );
}
