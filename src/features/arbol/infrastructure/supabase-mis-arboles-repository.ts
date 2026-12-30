// Adaptador de MisArbolesRepository: «Mis árboles» y crear árbol, con la sesión del usuario.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { MisArbolesRepository } from "../application/ports/mis-arboles-repository";
import { falloTecnico, rechazoDeCreacion } from "./errores";
import { aArbolId, aRol } from "./filas";
import { haySesion } from "./sesion";

export function createSupabaseMisArbolesRepository(cliente: SupabaseClient<Database>): MisArbolesRepository {
  return {
    async listar() {
      if (!(await haySesion(cliente))) return "sin_sesion";
      const { data, error } = await cliente.from("arboles").select("id, nombre, creado_en, miembros(rol)");
      if (error) throw falloTecnico(error);
      const { data: limite, error: sinLimite } = await cliente.rpc("limite_arboles_propios");
      if (sinLimite) throw falloTecnico(sinLimite);
      const arboles = data.flatMap(({ id, nombre, creado_en, miembros }) => {
        const rol = aRol(miembros);
        // Con un rol que no conocemos no se permite nada: tampoco se ofrece el árbol
        return rol ? [{ id: aArbolId(id), nombre, rol, creadoEn: creado_en }] : [];
      });
      return { arboles, limite };
    },
    async crear(nombre) {
      const { data, error } = await cliente.rpc("crear_arbol", { nombre });
      return error ? rechazoDeCreacion(error) : { id: aArbolId(data) };
    },
  };
}
