import type { Rol } from "./acceso";
import type { ArbolId } from "./arbol-id";

/** Un árbol tal como sale en «Mis árboles». `creadoEn` es la marca de tiempo ISO de la base de datos. */
export type ResumenArbol = {
  readonly id: ArbolId;
  readonly nombre: string;
  readonly rol: Rol;
  readonly creadoEn: string;
};

const ALFABETICO = new Intl.Collator("es", { sensitivity: "base" });

const esCompartido = ({ rol }: ResumenArbol): number => Number(rol !== "propietario");

export function contarPropios(arboles: readonly ResumenArbol[]): number {
  return arboles.filter((arbol) => !esCompartido(arbol)).length;
}

export function puedeCrearArbol({ propios, limite }: { readonly propios: number; readonly limite: number }): boolean {
  return propios < limite;
}

function compararCreacion(a: ResumenArbol, b: ResumenArbol): number {
  return Number(a.creadoEn > b.creadoEn) - Number(a.creadoEn < b.creadoEn);
}

/** Los propios primero; dentro de cada grupo, por nombre y, a igualdad, el creado antes (RF-17). */
export function ordenarArboles(arboles: readonly ResumenArbol[]): readonly ResumenArbol[] {
  return [...arboles].sort(
    (a, b) => esCompartido(a) - esCompartido(b) || ALFABETICO.compare(a.nombre, b.nombre) || compararCreacion(a, b),
  );
}
