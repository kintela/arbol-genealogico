import Link from "next/link";
import { AvisoDeSesiones } from "./AvisoDeSesiones";

type Props = { conSesion: boolean; sinCerrar: boolean };

/** La contraseña se ha guardado, pero no se ha podido iniciar la sesión (003/RF-25). */
export function ContrasenaCambiada({ conSesion, sinCerrar }: Props) {
  return (
    <section className="flex flex-col items-start gap-4">
      {/* El foco pasa al título para que un lector de pantalla anuncie el cambio. */}
      <h1 ref={(titulo) => titulo?.focus()} tabIndex={-1} className="text-2xl font-semibold">Contraseña cambiada</h1>
      {/* Con otra sesión, `/entrar` llevaría a los árboles de esa cuenta: primero hay que cerrarla, arriba. */}
      {conSesion ? (
        <p>
          En este navegador hay abierta una sesión de otra cuenta, que no ha cambiado. Ciérrala con «Cerrar sesión» antes de iniciar
          sesión con tu contraseña nueva.
        </p>
      ) : (
        <>
          <p>Ya puedes iniciar sesión con tu contraseña nueva.</p>
          <Link href="/entrar" className="underline">Iniciar sesión</Link>
        </>
      )}
      {sinCerrar && <AvisoDeSesiones />}
    </section>
  );
}
