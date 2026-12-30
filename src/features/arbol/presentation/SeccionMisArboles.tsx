import { io } from "next/cache";
import { redirect } from "next/navigation";
import { trail } from "@/shared/observability/track";
import { listarArboles } from "../composition";
import { MisArboles } from "./MisArboles";

export async function SeccionMisArboles() {
  await io(); // el rastro es de una petición, no del prerenderizado del build
  trail("arbol", "Abrir «Mis árboles»");
  const lista = await listarArboles();
  // El proxy ya redirige sin sesión: esto cubre la que se cierra entre una cosa y la otra
  if (!lista.ok) redirect("/entrar?volver=%2Farboles");
  return <MisArboles arboles={lista.arboles} puedeCrear={lista.puedeCrear} />;
}
