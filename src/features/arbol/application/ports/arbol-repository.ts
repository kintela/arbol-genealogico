import type { Arbol, Cambio } from "../../domain/arbol";

export interface ArbolRepository {
  leer(): Promise<Arbol>;
  /**
   * Lee, aplica el cambio y guarda en un solo paso: entre dos peticiones no se cuela ninguna otra.
   * `cambio` debe ser pura, porque un adaptador puede ejecutarla más de una vez.
   * 
   * La funcion del parametro cambio recibe un árbol y devuelve el árbol nuevo más un resultado
   * 
   * Promise<T>: devuelve solo el resultado. El árbol nuevo se lo queda el repositorio y lo guarda.
   */
  actualizar<T>(cambio: (arbol: Arbol) => Cambio<T>): Promise<T>;
}
