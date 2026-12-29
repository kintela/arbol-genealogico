// Es un adaptador: 
// la implementación real del puerto ArbolRepository, que guarda el árbol en la memoria del servidor.

import type { ArbolRepository } from "../application/ports/arbol-repository";
import { ARBOL_VACIO, type Arbol } from "../domain/arbol";

export type Almacen = { arbol: Arbol };

/**
 * Hace de constructor
 * 
 * Recibe una caja y devuelve un objeto con los dos métodos de la interfaz.
 * 
 * Si no le pasas ninguna, usa una con el árbol vacío (= { arbol: ARBOL_VACIO } es un valor por defecto).
 */
export function createInMemoryArbolRepository(almacen: Almacen = { arbol: ARBOL_VACIO }): ArbolRepository {
  return {
    // Devuelve lo que hay en la caja.
    async leer() {
      return almacen.arbol;
    },
    // Sin ningún await entre leer y escribir: así dos peticiones simultáneas no pueden saltarse las reglas
    async actualizar(cambio) {
      const { arbol, resultado } = cambio(almacen.arbol);
      almacen.arbol = arbol;
      return resultado;
    },
  };
}

// Solo informa a TypeScript de que esa variable existe.
// Está ahí porque, en desarrollo, Next vuelve a cargar los ficheros cada vez que guardas. 
// Con una variable normal perderías el árbol en cada cambio.
declare global {
  var almacenDelArbol: Almacen | undefined;
}

/**
 * El árbol de este proceso. Vive en `globalThis` porque la recarga de desarrollo vuelve a evaluar los módulos
 * y las páginas y las acciones pueden ir en bundles distintos. Solo se guarda el dato, no el repositorio.
 */
export function almacenCompartido(): Almacen {
  //globalThis es el objeto global de JavaScript, accesible desde cualquier fichero.
  // "??""= significa "asigna solo si aún no tiene valor". Es el clásico if (instancia == null) instancia = new ....
  globalThis.almacenDelArbol ??= { arbol: ARBOL_VACIO };
  return globalThis.almacenDelArbol;
}

// Limitación: 
// los datos se pierden al reiniciar el servidor. 
// En Vercel, además, puede haber varias instancias a la vez, cada una con su propio árbol. 
// Sirve para desarrollar y probar; para uso real hará falta el adaptador de Supabase.
