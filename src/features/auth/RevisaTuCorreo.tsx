import Link from "next/link";

/** La misma respuesta tenga o no cuenta el email (RF-3, RF-35). */
export function RevisaTuCorreo({ alPedirOtro }: { alPedirOtro?: () => void }) {
  return (
    <section className="flex flex-col items-start gap-4">
      {/* El foco pasa al título para que un lector de pantalla anuncie el cambio. */}
      <h1 ref={(titulo) => titulo?.focus()} tabIndex={-1} className="text-2xl font-semibold">Revisa tu correo</h1>
      <p>Te hemos enviado un enlace para elegir tu contraseña. Si no llega en unos minutos, puedes pedir otro.</p>
      {/* En «pedir otro enlace» un enlace a la misma dirección no haría nada: se vuelve al formulario. */}
      {alPedirOtro ? (
        <button type="button" onClick={alPedirOtro} className="underline">Pedir otro enlace</button>
      ) : (
        <Link href="/pedir-enlace" className="underline">Pedir otro enlace</Link>
      )}
      <p>
        Si ya tienes cuenta, no recibirás nada: <Link href="/entrar" className="underline">Iniciar sesión</Link>
      </p>
    </section>
  );
}
