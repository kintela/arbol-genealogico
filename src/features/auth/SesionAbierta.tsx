import { io } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { leerSesion } from "@/lib/supabase/sesion";
import { RecargarAlVolver } from "@/shared/components/RecargarAlVolver";
import { CerrarSesion } from "./CerrarSesion";

/** Con una sesión iniciada: se ofrece cerrarla y la pantalla no se restaura sin preguntar al servidor. */
export async function SesionAbierta() {
  await io(); // la librería mira la hora de la sesión: nada de esto puede prerenderizarse
  const { estado } = await leerSesion(await createClient());
  if (estado === "cerrada") return null;
  return (
    <>
      <RecargarAlVolver />
      <CerrarSesion />
    </>
  );
}
