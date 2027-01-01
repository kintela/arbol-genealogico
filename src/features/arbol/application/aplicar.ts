import { BusinessError } from "@/shared/observability/errors";
import type { Rol } from "../domain/acceso";
import type { Arbol } from "../domain/arbol";
import type { ArbolId } from "../domain/arbol-id";
import type { ArbolConParejas } from "../domain/pareja";
import type {
  ArbolAbierto, ArbolRepository, Escritura, Rechazos, SinPermiso, TipoDeEscritura,
} from "./ports/arbol-repository";

export type Denegado = { readonly ok: false; readonly motivo: "sin_sesion" | "arbol_no_disponible" | "sin_permiso" };

/** Adónde va el aviso de que las dos capas no coinciden. */
export type Avisar = (error: BusinessError) => void;

export type Puertos = { readonly repo: ArbolRepository; readonly avisar: Avisar };

type Motivado = { readonly motivo: string; readonly errores?: Readonly<Record<string, string>> };

/** Lo decidido sobre lo que se ha leído: o ya está el resultado, o falta guardarlo. */
export type Paso<R, Z> =
  | { readonly resultado: R }
  | {
      readonly guardar: () => Promise<{ readonly resultado: R } | { readonly rechazo: Z }>;
      readonly rechazado: (rechazo: Z) => R;
    };

/** El motivo, con el campo y el error cuando el rechazo es de un dato. */
function motivoDe({ motivo, errores }: Motivado): string {
  const campo = errores && Object.entries(errores)[0];
  return campo ? campo.join(".") : motivo;
}

/**
 * Decide y guarda. Si el almacén rechaza, decide otra vez sobre lo que hay ahora: si también rechaza, fue
 * otra petición simultánea; si lo sigue aceptando, las dos capas no coinciden. Nunca repite el guardado (RF-32).
 */
export async function guardarYComprobar<R, Z extends Motivado>(decidir: () => Promise<Paso<R, Z>>, avisar: Avisar): Promise<R> {
  const primero = await decidir();
  if (!("guardar" in primero)) return primero.resultado;
  const guardado = await primero.guardar();
  if ("resultado" in guardado) return guardado.resultado;
  const segundo = await decidir();
  if (!("guardar" in segundo)) return segundo.resultado;
  avisar(new BusinessError("arbol.desacuerdo", motivoDe(guardado.rechazo)));
  return segundo.rechazado(guardado.rechazo);
}

const denegado = (motivo: Denegado["motivo"]): Denegado => ({ ok: false, motivo });

type Abierto<A extends Arbol> = { readonly ok: true; readonly abierto: ArbolAbierto<A> } | Denegado;

/** Sesión y árbol, en ese orden. Un id mal formado (`null`) es un árbol que no está disponible (RF-42). */
async function abrirCon<A extends Arbol>(
  repo: ArbolRepository,
  arbolId: ArbolId | null,
  leer: (id: ArbolId) => Promise<ArbolAbierto<A> | "sin_sesion" | "arbol_no_disponible">,
): Promise<Abierto<A>> {
  if (!arbolId) return denegado((await repo.haySesion()) ? "arbol_no_disponible" : "sin_sesion");
  const apertura = await leer(arbolId);
  return typeof apertura === "string" ? denegado(apertura) : { ok: true, abierto: apertura };
}

export const abrirArbol = (repo: ArbolRepository, arbolId: ArbolId | null) =>
  abrirCon<Arbol>(repo, arbolId, (id) => repo.abrir(id));

/** La lectura de quien comprueba o enseña parejas (plan 004, P7). */
export const abrirArbolConParejas = (repo: ArbolRepository, arbolId: ArbolId | null) =>
  abrirCon<ArbolConParejas>(repo, arbolId, (id) => repo.abrirConParejas(id));

type Operacion<T extends TipoDeEscritura, R> = {
  readonly arbolId: ArbolId | null;
  readonly puede: (rol: Rol | null) => boolean;
  readonly decidir: (abierto: ArbolAbierto<ArbolConParejas>) => { readonly resultado: R; readonly escritura?: Escritura<T> };
  readonly rechazado: (rechazo: Rechazos[T], abierto: ArbolAbierto<ArbolConParejas>) => R;
};

function esSinPermiso(rechazo: Motivado): rechazo is SinPermiso {
  return rechazo.motivo === "sin_permiso";
}

/** Abre el árbol, comprueba el rol, decide y guarda, en el orden de rechazos de RF-42. */
export function aplicar<T extends TipoDeEscritura, R>({ repo, avisar }: Puertos, operacion: Operacion<T, R>) {
  const { arbolId, puede, decidir, rechazado } = operacion;
  const paso = async (): Promise<Paso<R | Denegado, Rechazos[T] | SinPermiso>> => {
    const apertura = await abrirArbolConParejas(repo, arbolId);
    if (!apertura.ok) return { resultado: apertura };
    const { abierto } = apertura;
    if (!puede(abierto.rol)) return { resultado: denegado("sin_permiso") };
    const { resultado, escritura } = decidir(abierto);
    if (!escritura) return { resultado };
    return {
      guardar: async () => {
        // Con escritura, el árbol se ha abierto: el id no es null
        const rechazo = await repo.guardar(arbolId!, escritura);
        return rechazo ? { rechazo } : { resultado };
      },
      rechazado: (rechazo) => (esSinPermiso(rechazo) ? denegado("sin_permiso") : rechazado(rechazo, abierto)),
    };
  };
  return guardarYComprobar(paso, avisar);
}
