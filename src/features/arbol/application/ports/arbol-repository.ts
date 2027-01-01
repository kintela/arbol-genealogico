import type { Rol } from "../../domain/acceso";
import type { Arbol, Filiacion } from "../../domain/arbol";
import type { ArbolId } from "../../domain/arbol-id";
import type { MotivoRechazo } from "../../domain/filiacion";
import type { ErrorNombreArbol, NombreArbol } from "../../domain/nombre-arbol";
import type { ArbolConParejas, ErroresPareja, Pareja } from "../../domain/pareja";
import type { ErroresPersona, Persona } from "../../domain/persona";
import type { PersonaId } from "../../domain/persona-id";

/** El árbol tal como lo ve quien lo pide, leído de una vez. `rol` es `null` si no lo conocemos. */
export type ArbolAbierto<A extends Arbol = Arbol> = { readonly nombre: string; readonly rol: Rol | null; readonly arbol: A };

type Apertura<A extends Arbol = Arbol> = ArbolAbierto<A> | "sin_sesion" | "arbol_no_disponible";

export type Escrituras = {
  readonly crear_persona: Persona;
  readonly editar_persona: Persona;
  readonly anadir_filiacion: Filiacion;
  readonly quitar_filiacion: Filiacion;
  readonly renombrar: NombreArbol;
  /** El id lo pone el almacén. */
  readonly anadir_pareja: Omit<Pareja, "id">;
  /** Solo el tipo y las fechas: las dos personas no se cambian (RF-20). */
  readonly cambiar_pareja: Pick<Pareja, "id" | "tipo" | "inicio" | "fin">;
  readonly quitar_pareja: Pick<Pareja, "id">;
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
    /** `nombrada` es la pareja a la que se refiere el motivo de una fecha. */
    | (DatosNoValidos<ErroresPersona> & { readonly nombrada?: PersonaId })
    | FichaNoDisponible
    | { readonly motivo: "edad_minima"; readonly vinculo: Filiacion };
  readonly anadir_filiacion:
    | { readonly motivo: Exclude<MotivoRechazo, "pareja_parentesco"> }
    | { readonly motivo: "pareja_parentesco"; readonly pareja: readonly PersonaId[] };
  readonly quitar_filiacion: FichaNoDisponible;
  readonly renombrar: DatosNoValidos<{ readonly nombre: ErrorNombreArbol }>;
  readonly anadir_pareja:
    | { readonly motivo: "ficha_no_disponible" | "uno_mismo" | "pareja_repetida" | "parentesco" | "no_coincidieron" }
    | (DatosNoValidos<ErroresPareja> & { readonly nombrada?: PersonaId });
  readonly cambiar_pareja:
    | { readonly motivo: "pareja_no_disponible" }
    | (DatosNoValidos<ErroresPareja> & { readonly nombrada?: PersonaId });
  readonly quitar_pareja: { readonly motivo: "pareja_no_disponible" };
};

export type SinPermiso = { readonly motivo: "sin_permiso" };

export type Rechazo<T extends TipoDeEscritura> = Rechazos[T] | SinPermiso;

export interface ArbolRepository {
  /** Solo hace falta cuando no hay un id de árbol con el que llamar a `abrir`. */
  haySesion(): Promise<boolean>;
  abrir(arbolId: ArbolId): Promise<Apertura>;
  /** Como `abrir`, y con las parejas leídas en el mismo instante. */
  abrirConParejas(arbolId: ArbolId): Promise<Apertura<ArbolConParejas>>;
  /** Guarda entero o no guarda: `null` es guardado. Las reglas se comprueban otra vez al guardar. */
  guardar<T extends TipoDeEscritura>(arbolId: ArbolId, escritura: Escritura<T>): Promise<Rechazo<T> | null>;
}
