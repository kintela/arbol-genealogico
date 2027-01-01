import { puedeEditarFichas } from "../domain/acceso";
import type { Cambio, FiliacionPedida, Resultado } from "../domain/arbol";
import type { ArbolId } from "../domain/arbol-id";
import { anadirProgenitor as anadirEnArbol, type MotivoRechazo, type ResultadoDeVinculo } from "../domain/filiacion";
import { ordenarPersonas } from "../domain/orden";
import type { ArbolConParejas } from "../domain/pareja";
import { soloNombre, type Persona } from "../domain/persona";
import { aplicar, type Puertos } from "./aplicar";
import type { Rechazos } from "./ports/arbol-repository";

export type MotivoAlta = MotivoRechazo | "progenitor_no_disponible";

type Nombres = readonly ReturnType<typeof soloNombre>[];

/** `pareja` son los nombres de quienes se quedarían como ascendiente y descendiente (004/RF-14). */
export type ResultadoDeProgenitor =
  | { readonly ok: true }
  | { readonly ok: false; readonly motivo: MotivoAlta; readonly pareja?: Nombres };

function conNombres({ motivo, pareja }: { readonly motivo: MotivoAlta; readonly pareja?: readonly Persona[] }) {
  return { ok: false as const, motivo, ...(pareja && { pareja: pareja.map(soloNombre) }) };
}

/** Distingue cuál de las dos fichas falta, para poder nombrar al progenitor elegido (RF-17). */
function anadirSobre(arbol: ArbolConParejas, { hijoId, progenitorId }: FiliacionPedida): Cambio<ResultadoDeVinculo | Resultado<MotivoAlta>> {
  const hijo = arbol.personas.find((persona) => persona.id === hijoId);
  if (!hijo) return { arbol, resultado: { ok: false, motivo: "ficha_no_disponible" } };
  const sinProgenitor = { arbol, resultado: { ok: false, motivo: "progenitor_no_disponible" } } as const;
  if (!progenitorId) return sinProgenitor;
  const cambio = anadirEnArbol(arbol, { hijoId: hijo.id, progenitorId });
  const { resultado } = cambio;
  return !resultado.ok && resultado.motivo === "ficha_no_disponible" ? sinProgenitor : cambio;
}

/** Postgres solo da los id de la pareja: los nombres salen del árbol leído. */
function rechazoDeAlta(rechazo: Rechazos["anadir_filiacion"], { personas }: ArbolConParejas): ResultadoDeProgenitor {
  if (rechazo.motivo !== "pareja_parentesco") return { ok: false, motivo: rechazo.motivo };
  const pareja = ordenarPersonas(personas.filter(({ id }) => rechazo.pareja.includes(id)));
  return conNombres({ motivo: rechazo.motivo, pareja });
}

export const anadirProgenitor = (puertos: Puertos) => (arbolId: ArbolId | null, filiacion: FiliacionPedida) =>
  aplicar<"anadir_filiacion", ResultadoDeProgenitor>(puertos, {
    arbolId,
    puede: puedeEditarFichas,
    decidir: ({ arbol }) => {
      const { resultado, arbol: nuevo } = anadirSobre(arbol, filiacion);
      if (!resultado.ok) return { resultado: conNombres(resultado) };
      // El vínculo recién añadido va el último
      return { resultado, escritura: { tipo: "anadir_filiacion", dato: nuevo.filiaciones.at(-1)! } };
    },
    rechazado: (rechazo, { arbol }) => rechazoDeAlta(rechazo, arbol),
  });
