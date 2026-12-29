import { io } from "next/cache";
import { trackFeatureUsed, trail } from "@/shared/observability/track";
import { listarPersonas } from "../composition";
import { ListaPersonas } from "./ListaPersonas";

export async function SeccionLista() {
  await io(); // el rastro es de una petición, no del prerenderizado del build
  trail("arbol", "Abrir lista");
  const personas = await listarPersonas();
  trackFeatureUsed("arbol", { pantalla: "lista" });
  return <ListaPersonas personas={personas} />;
}
