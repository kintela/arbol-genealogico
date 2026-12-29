import type { Arbol, Cambio, Filiacion, Resultado } from "../domain/arbol";
import { anadirProgenitor as anadirEnArbol, type MotivoRechazo } from "../domain/filiacion";
import type { ArbolRepository } from "./ports/arbol-repository";

export type MotivoAlta = MotivoRechazo | "progenitor_no_disponible";

/** Distingue cuál de las dos fichas falta, para poder nombrar al progenitor elegido (RF-17). */
function anadirSobre(arbol: Arbol, filiacion: Filiacion): Cambio<Resultado<MotivoAlta>> {
  const cambio = anadirEnArbol(arbol, filiacion);
  const { resultado } = cambio;
  if (resultado.ok || resultado.motivo !== "ficha_no_disponible") return cambio;
  const existeElHijo = arbol.personas.some((persona) => persona.id === filiacion.hijoId);
  return existeElHijo ? { arbol, resultado: { ok: false, motivo: "progenitor_no_disponible" } } : cambio;
}

export const anadirProgenitor = (repo: ArbolRepository) => async (filiacion: Filiacion) =>
  repo.actualizar((arbol) => anadirSobre(arbol, filiacion));
