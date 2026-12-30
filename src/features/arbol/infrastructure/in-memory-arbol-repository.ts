// Es un adaptador: 
// la implementación real del puerto ArbolRepository, que guarda el árbol en la memoria del servidor.
// Desde que las fichas se guardan en Supabase (spec 002) solo la usan los tests.

import type { ArbolRepository, Escritura, Escrituras, Rechazo, TipoDeEscritura } from "../application/ports/arbol-repository";
import type { Rol } from "../domain/acceso";
import { anadirPersona, editarPersona, type Arbol, type Cambio, type Filiacion, type Resultado } from "../domain/arbol";
import type { ArbolId } from "../domain/arbol-id";
import { anadirProgenitor, primerVinculoIncompatible, quitarProgenitor } from "../domain/filiacion";
import type { Persona } from "../domain/persona";

/** Un solo árbol, con quien lo está mirando. */
export type Almacen = { id: ArbolId; sesion: boolean; nombre: string; rol: Rol | null; arbol: Arbol };

/** El vínculo que ya no se podría añadir con los datos de `arbol`. */
function vinculoIncompatible(arbol: Arbol, personaId: Persona["id"]): Filiacion {
  return arbol.filiaciones
    .filter((filiacion) => filiacion.hijoId === personaId || filiacion.progenitorId === personaId)
    .find((filiacion) => {
      const sinEl = { ...arbol, filiaciones: arbol.filiaciones.filter((otra) => otra !== filiacion) };
      const { resultado } = anadirProgenitor(sinEl, filiacion);
      return !resultado.ok && resultado.motivo === "edad_minima";
    })!;
}

/** Aplica un cambio del dominio sobre lo que hay ahora: si ya no cabe, lo rechaza y no guarda. */
function cambiar<Motivo>(almacen: Almacen, { arbol, resultado }: Cambio<Resultado<Motivo>>): { motivo: Motivo } | null {
  if (!resultado.ok) return { motivo: resultado.motivo };
  almacen.arbol = arbol;
  return null;
}

function editar(almacen: Almacen, persona: Persona): Rechazo<"editar_persona"> | null {
  const editado = editarPersona(almacen.arbol, persona);
  if (editado.resultado.ok && primerVinculoIncompatible(almacen.arbol, persona.id, persona.nacimiento)) {
    return { motivo: "edad_minima", vinculo: vinculoIncompatible(editado.arbol, persona.id) };
  }
  return cambiar(almacen, editado);
}

const ESCRIBIR: { [T in TipoDeEscritura]: (almacen: Almacen, dato: Escrituras[T]) => Rechazo<T> | null } = {
  crear_persona: (almacen, persona) => cambiar(almacen, anadirPersona(almacen.arbol, persona)),
  editar_persona: editar,
  anadir_filiacion: (almacen, filiacion) => cambiar(almacen, anadirProgenitor(almacen.arbol, filiacion)),
  quitar_filiacion: (almacen, filiacion) => cambiar(almacen, quitarProgenitor(almacen.arbol, filiacion)),
  renombrar: (almacen, nombre) => {
    almacen.nombre = nombre;
    return null;
  },
};

function escribir<T extends TipoDeEscritura>(almacen: Almacen, { tipo, dato }: Escritura<T>): Rechazo<T> | null {
  return ESCRIBIR[tipo](almacen, dato);
}

export function createInMemoryArbolRepository(almacen: Almacen): ArbolRepository {
  return {
    async haySesion() {
      return almacen.sesion;
    },
    async abrir(arbolId) {
      if (!almacen.sesion) return "sin_sesion";
      if (arbolId !== almacen.id) return "arbol_no_disponible";
      const { nombre, rol, arbol } = almacen;
      return { nombre, rol, arbol };
    },
    // Sin ningún await entre comprobar y escribir: así dos peticiones simultáneas no pueden saltarse las reglas
    async guardar(_arbolId, escritura) {
      return escribir(almacen, escritura);
    },
  };
}

// Limitación: 
// los datos se pierden al reiniciar el servidor. 
// En Vercel, además, puede haber varias instancias a la vez, cada una con su propio árbol. 
// Sirve para desarrollar y probar; para uso real hará falta el adaptador de Supabase.
