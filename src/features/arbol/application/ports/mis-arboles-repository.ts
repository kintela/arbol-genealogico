import type { ArbolId } from "../../domain/arbol-id";
import type { ResumenArbol } from "../../domain/arboles";
import type { ErrorNombreArbol, NombreArbol } from "../../domain/nombre-arbol";

export type RechazoDeArbol =
  | { readonly motivo: "sin_sesion" }
  | { readonly motivo: "limite_de_arboles" }
  | { readonly motivo: "datos_no_validos"; readonly errores: { readonly nombre: ErrorNombreArbol } };

export interface MisArbolesRepository {
  /** Los árboles de quien pregunta y el límite de árboles propios, sin ordenar. */
  listar(): Promise<{ readonly arboles: readonly ResumenArbol[]; readonly limite: number } | "sin_sesion">;
  crear(nombre: NombreArbol): Promise<{ readonly id: ArbolId } | RechazoDeArbol>;
}
