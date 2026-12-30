// Los códigos de Postgres (migraciones de la spec 002) en el vocabulario de los puertos. Lo que no encaja se
// lanza: es un fallo nuestro o del servicio, no un rechazo esperado.
import type { PostgrestError } from "@supabase/supabase-js";
import type { Rechazo, Rechazos, TipoDeEscritura } from "../application/ports/arbol-repository";
import type { RechazoDeArbol } from "../application/ports/mis-arboles-repository";
import type { MotivoRechazo } from "../domain/filiacion";
import type { ErrorNombreArbol } from "../domain/nombre-arbol";
import type { ErroresPersona } from "../domain/persona";
import { leerPersonaId } from "../domain/persona-id";

export type ErrorDeSupabase = Pick<PostgrestError, "code" | "message" | "details">;

const SIN_PERMISO = "42501";
/** `raise exception` en un trigger o una función: el mensaje es nuestro código estable. */
const REGLA = "P0001";

/** Sin el mensaje de Postgres, que puede llevar datos personales, salvo que sea uno de nuestros códigos. */
export function falloTecnico({ code, message }: ErrorDeSupabase): Error {
  return new Error(`Supabase ha fallado: ${code === REGLA || !code ? message : code}`);
}

const ERRORES_DE_FICHA: readonly ErroresPersona[] = [
  { nombre: "obligatorio" },
  { nombre: "demasiado_largo" },
  { apellidos: "demasiado_largo" },
  { nacimiento: "no_valida" },
  { nacimiento: "futura" },
  { defuncion: "no_valida" },
  { defuncion: "futura" },
  { defuncion: "anterior_al_nacimiento" },
];

const ERRORES_DE_NOMBRE: readonly ErrorNombreArbol[] = ["obligatorio", "demasiado_largo"];

const MOTIVOS_DE_VINCULO: readonly MotivoRechazo[] = [
  "ficha_no_disponible",
  "uno_mismo",
  "vinculo_repetido",
  "maximo_progenitores",
  "ciclo",
  "edad_minima",
];

function datosDeFicha({ message }: ErrorDeSupabase) {
  const errores = ERRORES_DE_FICHA.find((error) => Object.entries(error)[0]!.join(".") === message);
  return errores && ({ motivo: "datos_no_validos", errores } as const);
}

function datosDeArbol({ message }: ErrorDeSupabase) {
  const nombre = ERRORES_DE_NOMBRE.find((error) => `nombre.${error}` === message);
  return nombre && ({ motivo: "datos_no_validos", errores: { nombre } } as const);
}

/** El detalle lleva «<progenitor> <hijo>», para poder nombrarlos. */
function edadMinima({ message, details }: ErrorDeSupabase): Rechazos["editar_persona"] | undefined {
  const [progenitorId, hijoId] = details.split(" ").map(leerPersonaId);
  if (message !== "edad_minima" || !progenitorId || !hijoId) return undefined;
  return { motivo: "edad_minima", vinculo: { hijoId, progenitorId } };
}

const TRADUCIR: { [T in TipoDeEscritura]: (error: ErrorDeSupabase) => Rechazos[T] | undefined } = {
  crear_persona: (error) => (error.message === "limite_de_fichas" ? { motivo: "limite_de_fichas" } : datosDeFicha(error)),
  editar_persona: (error) => datosDeFicha(error) ?? edadMinima(error),
  anadir_filiacion: ({ message }) => {
    const motivo = MOTIVOS_DE_VINCULO.find((conocido) => conocido === message);
    return motivo && { motivo };
  },
  quitar_filiacion: () => undefined,
  renombrar: datosDeArbol,
};

export function rechazoDeEscritura<T extends TipoDeEscritura>(tipo: T, error: ErrorDeSupabase): Rechazo<T> {
  if (error.code === SIN_PERMISO) return { motivo: "sin_permiso" };
  const rechazo = error.code === REGLA ? TRADUCIR[tipo](error) : undefined;
  if (!rechazo) throw falloTecnico(error);
  return rechazo;
}

/** Sin sesión no hay permiso para ejecutar `crear_arbol`. */
export function rechazoDeCreacion(error: ErrorDeSupabase): RechazoDeArbol {
  if (error.code === SIN_PERMISO) return { motivo: "sin_sesion" };
  if (error.code === REGLA && error.message === "limite_de_arboles") return { motivo: "limite_de_arboles" };
  const rechazo = error.code === REGLA ? datosDeArbol(error) : undefined;
  if (!rechazo) throw falloTecnico(error);
  return rechazo;
}
