import Link from "next/link";

type Props = { recuperacion: boolean; alPedirOtro?: () => void };

/** La misma respuesta tenga o no cuenta el email (RF-3, RF-35; 003/RF-3). */
export function RevisaTuCorreo({ recuperacion, alPedirOtro }: Props) {
  return (
    <section className="flex flex-col items-start gap-4">
      {/* El foco pasa al título para que un lector de pantalla anuncie el cambio. */}
      <h1 ref={(titulo) => titulo?.focus()} tabIndex={-1} className="text-2xl font-semibold">Revisa tu correo</h1>
      <p>
        {recuperacion ? "El enlace solo llega si ese email tiene cuenta." : "Te hemos enviado un enlace para elegir tu contraseña."} Si no
        llega en unos minutos, puedes pedir otro.
      </p>
      {/* En «pedir otro enlace» un enlace a la misma dirección no haría nada: se vuelve al formulario. */}
      {alPedirOtro ? (
        <button type="button" onClick={alPedirOtro} className="underline">Pedir otro enlace</button>
      ) : (
        <Link href="/pedir-enlace" className="underline">Pedir otro enlace</Link>
      )}
      <p>
        {!recuperacion && "Si ya tienes cuenta, no recibirás nada: "}
        <Link href="/entrar" className="underline">Iniciar sesión</Link>
      </p>
    </section>
  );
}
