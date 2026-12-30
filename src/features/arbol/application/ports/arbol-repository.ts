import type { Rol } from "../../domain/acceso";
import type { Arbol, Filiacion } from "../../domain/arbol";
import type { ArbolId } from "../../domain/arbol-id";
import type { MotivoRechazo } from "../../domain/filiacion";
import type { ErrorNombreArbol, NombreArbol } from "../../domain/nombre-arbol";
import type { ErroresPersona, Persona } from "../../domain/persona";

/** El árbol tal como lo ve quien lo pide, leído de una vez. `rol` es `null` si no lo conocemos. */
export type ArbolAbierto = { readonly nombre: string; readonly rol: Rol | null; readonly arbol: Arbol };

type Apertura = ArbolAbierto | "sin_sesion" | "arbol_no_disponible";

export type Escrituras = {
  readonly crear_persona: Persona;
  readonly editar_persona: Persona;
  readonly anadir_filiacion: Filiacion;
  readonly quitar_filiacion: Filiacion;
  readonly renombrar: NombreArbol;
};

export type TipoDeEscritura = keyof Escrituras;

export type Escritura<T extends TipoDeEscritura = TipoDeEscritura> = {
  [K in T]: { readonly tipo: K; readonly dato: Escrituras[K] };
}[T];

type DatosNoValidos<Errores> = { readonly motivo: "datos_no_validos"; readonly errores: Errores };
type FichaNoDisponible = { readonly motivo: "ficha_no_disponible" };

/** Con qué puede rechazar el almacén cada escritura, ya en el vocabulario de la aplicación. */
export type Rechazos = {
  readonly crear_persona: DatosNoValidos<ErroresPersona> | { readonly motivo: "limite_de_fichas" };
  readonly editar_persona:
    | DatosNoValidos<ErroresPersona>
    | FichaNoDisponible
    | { readonly motivo: "edad_minima"; readonly vinculo: Filiacion };
  readonly anadir_filiacion: { readonly motivo: MotivoRechazo };
  readonly quitar_filiacion: FichaNoDisponible;
  readonly renombrar: DatosNoValidos<{ readonly nombre: ErrorNombreArbol }>;
};

export type SinPermiso = { readonly motivo: "sin_permiso" };

export type Rechazo<T extends TipoDeEscritura> = Rechazos[T] | SinPermiso;

export interface ArbolRepository {
  /** Solo hace falta cuando no hay un id de árbol con el que llamar a `abrir`. */
  haySesion(): Promise<boolean>;
  abrir(arbolId: ArbolId): Promise<Apertura>;
  /** Guarda entero o no guarda: `null` es guardado. Las reglas se comprueban otra vez al guardar. */
  guardar<T extends TipoDeEscritura>(arbolId: ArbolId, escritura: Escritura<T>): Promise<Rechazo<T> | null>;
}
