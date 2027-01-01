// Varios árboles en memoria tras el puerto, para probar la composición real sin Supabase.
import type { ArbolRepository } from "@/features/arbol/application/ports/arbol-repository";
import type { ArbolId } from "@/features/arbol/domain/arbol-id";
import { createInMemoryArbolRepository, type Almacen } from "@/features/arbol/infrastructure/in-memory-arbol-repository";

/** Quien pregunta: tiene o no sesión, y solo ve los árboles de la lista. */
export function repositorioDe(sesion: () => boolean, almacenes: () => readonly Almacen[]): ArbolRepository {
  const de = (id: ArbolId) => {
    const almacen = almacenes().find((candidato) => candidato.id === id);
    return almacen && createInMemoryArbolRepository({ ...almacen, sesion: sesion() });
  };
  return {
    async haySesion() {
      return sesion();
    },
    async abrir(arbolId) {
      if (!sesion()) return "sin_sesion";
      return (await de(arbolId)?.abrir(arbolId)) ?? "arbol_no_disponible";
    },
    async abrirConParejas(arbolId) {
      if (!sesion()) return "sin_sesion";
      return (await de(arbolId)?.abrirConParejas(arbolId)) ?? "arbol_no_disponible";
    },
    async guardar(arbolId, escritura) {
      const almacen = almacenes().find((candidato) => candidato.id === arbolId)!;
      return createInMemoryArbolRepository(almacen).guardar(arbolId, escritura);
    },
  };
}
