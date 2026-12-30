import type { ArbolId } from "../domain/arbol-id";
import { ArbolNoDisponible } from "./ArbolNoDisponible";
import { FichaNoDisponible } from "./FichaNoDisponible";

/** Lo que se pinta en lugar del formulario cuando ya no hay sobre qué operar, o `null` si sigue valiendo. */
export function sustitutoDelFormulario(motivo: string | undefined, arbolId: ArbolId) {
  if (motivo === "arbol_no_disponible") return <ArbolNoDisponible />;
  if (motivo === "ficha_no_disponible") return <FichaNoDisponible arbolId={arbolId} />;
  return null;
}
