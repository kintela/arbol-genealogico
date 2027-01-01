// Los códigos de Postgres (migraciones de la spec 002) en el vocabulario de los puertos. Lo que no encaja se
// lanza: es un fallo nuestro o del servicio, no un rechazo esperado.
import type { PostgrestError } from "@supabase/supabase-js";
import type { Rechazo, Rechazos, TipoDeEscritura } from "../application/ports/arbol-repository";
import type { RechazoDeArbol } from "../application/ports/mis-arboles-repository";
import type { MotivoRechazo } from "../domain/filiacion";
import type { ErrorNombreArbol } from "../domain/nombre-arbol";
import type { ErroresPareja } from "../domain/pareja";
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
  { nacimiento: "tras_morir_pareja" },
  { nacimiento: "tras_inicio" },
  { nacimiento: "tras_fin" },
  { defuncion: "antes_de_nacer_pareja" },
  { defuncion: "antes_del_inicio" },
  { defuncion: "antes_del_fin" },
];

const ERRORES_DE_NOMBRE: readonly ErrorNombreArbol[] = ["obligatorio", "demasiado_largo"];

const MOTIVOS_DE_VINCULO: readonly Exclude<MotivoRechazo, "pareja_parentesco">[] = [
  "ficha_no_disponible",
  "uno_mismo",
  "vinculo_repetido",
  "maximo_progenitores",
  "ciclo",
  "edad_minima",
];

const MOTIVOS_DE_PAREJA = ["ficha_no_disponible", "uno_mismo", "pareja_repetida", "parentesco", "no_coincidieron"] as const;

const ERRORES_DE_PAREJA: readonly ErroresPareja[] = [
  { tipo: "no_admitido" },
  { inicio: "no_valida" },
  { inicio: "futura" },
  { inicio: "antes_de_nacer" },
  { inicio: "tras_morir" },
  { fin: "no_valida" },
  { fin: "futura" },
  { fin: "anterior_al_inicio" },
  { fin: "antes_de_nacer" },
  { fin: "tras_morir" },
];

/** En los motivos de encaje, el detalle lleva el id de la persona a la que se refieren. */
function conNombrada<Errores extends object>(conocidos: readonly Errores[], { message, details }: ErrorDeSupabase) {
  const errores = conocidos.find((error) => Object.entries(error)[0]!.join(".") === message);
  if (!errores) return undefined;
  // Sin detalle llega como null, aunque el tipo diga otra cosa
  const nombrada = leerPersonaId(String(details));
  return { motivo: "datos_no_validos" as const, errores, ...(nombrada && { nombrada }) };
}

const datosDePareja = (error: ErrorDeSupabase) => conNombrada(ERRORES_DE_PAREJA, error);

/** Los motivos por las personas solo se dan al añadir: un cambio no las toca. */
function altaDePareja(error: ErrorDeSupabase): Rechazos["anadir_pareja"] | undefined {
  const motivo = MOTIVOS_DE_PAREJA.find((conocido) => conocido === error.message);
  return motivo ? { motivo } : datosDePareja(error);
}

const datosDeFicha = (error: ErrorDeSupabase) => conNombrada(ERRORES_DE_FICHA, error);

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

/** El detalle lleva los dos id de la pareja que se quedaría en línea, para poder nombrarlos. */
function altaDeVinculo({ message, details }: ErrorDeSupabase): Rechazos["anadir_filiacion"] | undefined {
  const motivo = MOTIVOS_DE_VINCULO.find((conocido) => conocido === message);
  if (motivo) return { motivo };
  if (message !== "pareja_parentesco") return undefined;
  const pareja = details.split(" ").flatMap((id) => leerPersonaId(id) ?? []);
  return { motivo: "pareja_parentesco", pareja };
}

const TRADUCIR: { [T in TipoDeEscritura]: (error: ErrorDeSupabase) => Rechazos[T] | undefined } = {
  crear_persona: (error) => (error.message === "limite_de_fichas" ? { motivo: "limite_de_fichas" } : datosDeFicha(error)),
  editar_persona: (error) => datosDeFicha(error) ?? edadMinima(error),
  anadir_filiacion: altaDeVinculo,
  quitar_filiacion: () => undefined,
  renombrar: datosDeArbol,
  anadir_pareja: altaDePareja,
  cambiar_pareja: datosDePareja,
  quitar_pareja: () => undefined,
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
