import Link from "next/link";
import { SESIONES_SIN_CERRAR } from "./textos";

/** La contraseña se ha cambiado, pero en otros dispositivos puede seguir dentro alguien (003/RF-26). */
export function AvisoDeSesiones() {
  return (
    <div role="alert" className="flex flex-col items-start gap-2">
      <p>{SESIONES_SIN_CERRAR}</p>
      <Link href="/recuperar-contrasena" className="underline">Recuperar la contraseña</Link>
    </div>
  );
}
