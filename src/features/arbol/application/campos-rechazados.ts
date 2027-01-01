import type { ArbolConParejas } from "../domain/pareja";
import { soloNombre } from "../domain/persona";
import type { PersonaId } from "../domain/persona-id";

type DeCampos<Errores> = { readonly motivo: "datos_no_validos"; readonly errores: Errores; readonly nombrada?: PersonaId };

/** Postgres solo da el id de la persona a la que se refiere el motivo: el nombre sale del árbol leído. */
export function camposRechazados<Errores extends object>(
  { motivo, errores, nombrada }: DeCampos<Errores>,
  { personas }: ArbolConParejas,
) {
  const persona = personas.find(({ id }) => id === nombrada);
  if (!persona) return { ok: false as const, motivo, errores };
  // Postgres da el motivo de un solo campo
  const nombrados = Object.fromEntries(Object.keys(errores).map((campo) => [campo, soloNombre(persona)]));
  return { ok: false as const, motivo, errores, nombrados };
}
