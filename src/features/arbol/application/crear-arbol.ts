import { contarPropios, puedeCrearArbol } from "../domain/arboles";
import type { ArbolId } from "../domain/arbol-id";
import { validarNombreArbol, type ErrorNombreArbol, type NombreArbol } from "../domain/nombre-arbol";
import { guardarYComprobar, type Avisar, type Paso } from "./aplicar";
import type { MisArbolesRepository, RechazoDeArbol } from "./ports/mis-arboles-repository";

export type ResultadoCreacion =
  | { readonly ok: true; readonly id: ArbolId }
  | { readonly ok: false; readonly motivo: "sin_sesion" }
  | { readonly ok: false; readonly motivo: "limite_de_arboles"; readonly limite: number }
  | { readonly ok: false; readonly motivo: "datos_no_validos"; readonly errores: { readonly nombre: ErrorNombreArbol } };

async function guardar(repo: MisArbolesRepository, nombre: NombreArbol) {
  const creado = await repo.crear(nombre);
  return "id" in creado ? { resultado: { ok: true, id: creado.id } as const } : { rechazo: creado };
}

function conLimite(rechazo: RechazoDeArbol, limite: number): ResultadoCreacion {
  return rechazo.motivo === "limite_de_arboles" ? { ok: false, motivo: rechazo.motivo, limite } : { ok: false, ...rechazo };
}

/** Sesión y, después, las reglas: primero el límite, porque al alcanzarlo ningún nombre sirve. */
export const crearArbol =
  ({ repo, avisar }: { readonly repo: MisArbolesRepository; readonly avisar: Avisar }) =>
  (texto: string): Promise<ResultadoCreacion> => {
    const paso = async (): Promise<Paso<ResultadoCreacion, RechazoDeArbol>> => {
      const estado = await repo.listar();
      if (estado === "sin_sesion") return { resultado: { ok: false, motivo: "sin_sesion" } };
      const { arboles, limite } = estado;
      if (!puedeCrearArbol({ propios: contarPropios(arboles), limite })) {
        return { resultado: { ok: false, motivo: "limite_de_arboles", limite } };
      }
      const validacion = validarNombreArbol(texto);
      if (!validacion.ok) return { resultado: { ok: false, motivo: "datos_no_validos", errores: { nombre: validacion.error } } };
      return { guardar: () => guardar(repo, validacion.nombre), rechazado: (rechazo) => conLimite(rechazo, limite) };
    };
    return guardarYComprobar(paso, avisar);
  };
