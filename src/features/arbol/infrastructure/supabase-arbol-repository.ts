// Adaptador de ArbolRepository sobre las tablas de Supabase, con la sesión del usuario: RLS decide qué ve.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type {
  ArbolRepository, Escritura, Escrituras, Rechazo, TipoDeEscritura,
} from "../application/ports/arbol-repository";
import type { ArbolId } from "../domain/arbol-id";
import { falloTecnico, rechazoDeEscritura } from "./errores";
import { aFiliacion, aPareja, aPersona, aRol } from "./filas";
import { haySesion } from "./sesion";

type Cliente = SupabaseClient<Database>;

type Escribir<T extends TipoDeEscritura> = (cliente: Cliente, arbolId: ArbolId, dato: Escrituras[T]) => Promise<Rechazo<T> | null>;

/**
 * Un cambio o un borrado que RLS no permite no da error: no encuentra filas. Con fichas, vínculos y parejas se
 * responde que no está disponible, y el caso de uso vuelve a abrir el árbol y ve si lo que falta es el rol.
 */
const ESCRIBIR: { [T in TipoDeEscritura]: Escribir<T> } = {
  async crear_persona(cliente, arbolId, persona) {
    const { error } = await cliente.from("personas").insert({ arbol_id: arbolId, ...persona });
    return error ? rechazoDeEscritura("crear_persona", error) : null;
  },
  async editar_persona(cliente, arbolId, { id, ...datos }) {
    const { data, error } = await cliente.from("personas").update(datos).eq("arbol_id", arbolId).eq("id", id).select("id");
    if (error) return rechazoDeEscritura("editar_persona", error);
    return data.length ? null : { motivo: "ficha_no_disponible" };
  },
  async anadir_filiacion(cliente, arbolId, { hijoId, progenitorId }) {
    const fila = { arbol_id: arbolId, hijo_id: hijoId, progenitor_id: progenitorId };
    const { error } = await cliente.from("filiaciones").insert(fila);
    return error ? rechazoDeEscritura("anadir_filiacion", error) : null;
  },
  async quitar_filiacion(cliente, arbolId, { hijoId, progenitorId }) {
    const { data, error } = await cliente
      .from("filiaciones")
      .delete()
      .match({ arbol_id: arbolId, hijo_id: hijoId, progenitor_id: progenitorId })
      .select("hijo_id");
    if (error) return rechazoDeEscritura("quitar_filiacion", error);
    return data.length ? null : { motivo: "ficha_no_disponible" };
  },
  async anadir_pareja(cliente, arbolId, { personaAId, personaBId, tipo, inicio, fin }) {
    // El orden del par lo pone la base de datos
    const fila = { arbol_id: arbolId, persona_a_id: personaAId, persona_b_id: personaBId, tipo, inicio, fin };
    const { error } = await cliente.from("parejas").insert(fila);
    return error ? rechazoDeEscritura("anadir_pareja", error) : null;
  },
  async cambiar_pareja(cliente, arbolId, { id, ...datos }) {
    const { data, error } = await cliente.from("parejas").update(datos).eq("arbol_id", arbolId).eq("id", id).select("id");
    if (error) return rechazoDeEscritura("cambiar_pareja", error);
    return data.length ? null : { motivo: "pareja_no_disponible" };
  },
  async quitar_pareja(cliente, arbolId, { id }) {
    const { data, error } = await cliente.from("parejas").delete().eq("arbol_id", arbolId).eq("id", id).select("id");
    if (error) return rechazoDeEscritura("quitar_pareja", error);
    return data.length ? null : { motivo: "pareja_no_disponible" };
  },
  async renombrar(cliente, arbolId, nombre) {
    const { data, error } = await cliente.from("arboles").update({ nombre }).eq("id", arbolId).select("id");
    if (error) return rechazoDeEscritura("renombrar", error);
    // Solo cambia filas el Propietario
    return data.length ? null : { motivo: "sin_permiso" };
  },
};

function escribir<T extends TipoDeEscritura>(cliente: Cliente, arbolId: ArbolId, { tipo, dato }: Escritura<T>) {
  return ESCRIBIR[tipo](cliente, arbolId, dato);
}

const COLUMNAS_DEL_ARBOL =
  "nombre, miembros(rol), personas(id, nombre, apellidos, nacimiento, defuncion), filiaciones(hijo_id, progenitor_id)";
const COLUMNAS_CON_PAREJAS = `${COLUMNAS_DEL_ARBOL}, parejas(id, persona_a_id, persona_b_id, tipo, inicio, fin)` as const;

/** Una sola consulta, para que todo sea del mismo instante. `null` es un árbol que no está disponible. */
async function leerArbol<Columnas extends string>(cliente: Cliente, arbolId: ArbolId, columnas: Columnas) {
  const { data, error } = await cliente
    .from("arboles")
    .select(columnas)
    .eq("id", arbolId)
    // El orden de creación es el de la lista y el de los progenitores en la ficha
    .order("creada_en", { referencedTable: "personas" })
    .order("creada_en", { referencedTable: "filiaciones" })
    .maybeSingle();
  if (error) throw falloTecnico(error);
  return data;
}

type FilaArbol = NonNullable<Awaited<ReturnType<typeof leerArbol<typeof COLUMNAS_DEL_ARBOL>>>>;

function aArbolAbierto({ nombre, miembros, personas, filiaciones }: FilaArbol) {
  return { nombre, rol: aRol(miembros), arbol: { personas: personas.map(aPersona), filiaciones: filiaciones.map(aFiliacion) } };
}

export function createSupabaseArbolRepository(cliente: Cliente): ArbolRepository {
  return {
    haySesion: () => haySesion(cliente),
    async abrir(arbolId) {
      if (!(await haySesion(cliente))) return "sin_sesion";
      const fila = await leerArbol(cliente, arbolId, COLUMNAS_DEL_ARBOL);
      // RLS no distingue el árbol ajeno del que no existe: no llega ninguna fila
      return fila ? aArbolAbierto(fila) : "arbol_no_disponible";
    },
    async abrirConParejas(arbolId) {
      if (!(await haySesion(cliente))) return "sin_sesion";
      const fila = await leerArbol(cliente, arbolId, COLUMNAS_CON_PAREJAS);
      if (!fila) return "arbol_no_disponible";
      const abierto = aArbolAbierto(fila);
      const parejas = fila.parejas.map((pareja) => aPareja(pareja, abierto.arbol.personas));
      return { ...abierto, arbol: { ...abierto.arbol, parejas } };
    },
    guardar: (arbolId, escritura) => escribir(cliente, arbolId, escritura),
  };
}
