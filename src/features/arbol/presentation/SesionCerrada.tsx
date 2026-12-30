import Link from "next/link";

/** Acompaña al formulario, que conserva lo escrito: se entra en otra pestaña y se vuelve a enviar (RF-48). */
export function SesionCerrada() {
  return (
    <div className="flex flex-col items-start gap-2">
      <p role="alert">Tu sesión se ha cerrado y no se ha guardado nada.</p>
      <Link href="/entrar" target="_blank" className="underline">
        Iniciar sesión en otra pestaña
      </Link>
    </div>
  );
}
