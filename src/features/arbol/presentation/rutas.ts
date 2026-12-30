import type { ArbolId } from "../domain/arbol-id";
import type { PersonaId } from "../domain/persona-id";

export const RUTA_DE_MIS_ARBOLES = "/arboles";

export const rutaDeArbol = (arbolId: ArbolId) => `${RUTA_DE_MIS_ARBOLES}/${arbolId}`;

export const rutaDeNombre = (arbolId: ArbolId) => `${rutaDeArbol(arbolId)}/nombre`;

export const rutaDeAlta = (arbolId: ArbolId) => `${rutaDeArbol(arbolId)}/personas/nueva`;

export const rutaDeFicha = ({ arbolId, personaId }: { arbolId: ArbolId; personaId: PersonaId }) =>
  `${rutaDeArbol(arbolId)}/personas/${personaId}`;
