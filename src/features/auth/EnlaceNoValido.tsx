import Link from "next/link";

type Props = { titulo?: string; explicacion?: string; conSesion?: boolean };

/** El enlace ya no vale para elegir la contraseña: se ofrece pedir otro (RF-5), que sigue las reglas de la recuperación (003/RF-13). */
export function EnlaceNoValido({
  titulo = "El enlace no sirve",
  explicacion = "Puede que haya caducado, que ya se haya usado o que hayas pedido otro después.",
  conSesion,
}: Props) {
  return (
    <section className="flex flex-col items-start gap-4">
      {/* El foco pasa al título para que un lector de pantalla anuncie el cambio. */}
      <h1 ref={(encabezado) => encabezado?.focus()} tabIndex={-1} className="text-2xl font-semibold">{titulo}</h1>
      <p>{explicacion}</p>
      <Link href="/recuperar-contrasena" className="underline">Pedir otro enlace</Link>
      {conSesion && <Link href="/arboles" className="underline">Ir a Mis árboles</Link>}
    </section>
  );
}
