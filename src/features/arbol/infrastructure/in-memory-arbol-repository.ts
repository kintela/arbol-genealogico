// Es un adaptador: 
// la implementación real del puerto ArbolRepository, que guarda el árbol en la memoria del servidor.
// Desde que las fichas se guardan en Supabase (spec 002) solo la usan los tests.

import type { ArbolRepository, Escritura, Escrituras, Rechazo, TipoDeEscritura } from "../application/ports/arbol-repository";
import type { Rol } from "../domain/acceso";
import { anadirPersona, editarPersona, type Arbol, type Cambio, type Filiacion, type Resultado } from "../domain/arbol";
import type { ArbolId } from "../domain/arbol-id";
import { encajeConParejas } from "../domain/edicion";
import { anadirProgenitor, primerVinculoIncompatible, quitarProgenitor } from "../domain/filiacion";
import { anadirPareja, cambiarPareja } from "../domain/emparejar";
import { fechaEnMadrid } from "../domain/fecha-parcial";
import type { Pareja } from "../domain/pareja";
import { leerParejaId } from "../domain/pareja-id";
import type { Persona } from "../domain/persona";

/** Un solo árbol, con quien lo está mirando. */
export type Almacen = {
  id: ArbolId;
  sesion: boolean;
  nombre: string;
  rol: Rol | null;
  arbol: Arbol;
  parejas?: readonly Pareja[];
};

/** El vínculo que ya no se podría añadir con los datos de `arbol`. */
function vinculoIncompatible(arbol: Arbol, personaId: Persona["id"]): Filiacion {
  return arbol.filiaciones
    .filter((filiacion) => filiacion.hijoId === personaId || filiacion.progenitorId === personaId)
    .find((filiacion) => {
      const sinEl = { ...arbol, filiaciones: arbol.filiaciones.filter((otra) => otra !== filiacion) };
      const { resultado } = anadirProgenitor({ ...sinEl, parejas: [] }, filiacion);
      return !resultado.ok && resultado.motivo === "edad_minima";
    })!;
}

/** Aplica un cambio del dominio sobre lo que hay ahora: si ya no cabe, lo rechaza y no guarda. */
function cambiar<Motivo>(almacen: Almacen, { arbol, resultado }: Cambio<Resultado<Motivo>>): { motivo: Motivo } | null {
  if (!resultado.ok) return { motivo: resultado.motivo };
  almacen.arbol = arbol;
  return null;
}

function rechazoPorPareja({ errores, nombradas }: NonNullable<ReturnType<typeof encajeConParejas>>): Rechazo<"editar_persona"> {
  const [campo] = Object.keys(errores) as [keyof typeof nombradas];
  return { motivo: "datos_no_validos", errores: { [campo]: errores[campo] }, nombrada: nombradas[campo]!.id };
}

function editar(almacen: Almacen, persona: Persona): Rechazo<"editar_persona"> | null {
  const editado = editarPersona(almacen.arbol, persona);
  if (editado.resultado.ok && primerVinculoIncompatible(almacen.arbol, persona.id, persona.nacimiento)) {
    return { motivo: "edad_minima", vinculo: vinculoIncompatible(editado.arbol, persona.id) };
  }
  // Como Postgres, que solo da el motivo de un campo
  const encaje = editado.resultado.ok && encajeConParejas({ ...almacen.arbol, parejas: almacen.parejas ?? [] }, persona.id, persona);
  if (encaje) return rechazoPorPareja(encaje);
  return cambiar(almacen, editado);
}

/** Como Postgres, con las parejas a la vista y, en el rechazo, los dos id de la que se quedaría en línea. */
function vincular(almacen: Almacen, filiacion: Filiacion): Rechazo<"anadir_filiacion"> | null {
  const parejas = almacen.parejas ?? [];
  const { arbol, resultado } = anadirProgenitor({ ...almacen.arbol, parejas }, filiacion);
  if (resultado.ok) {
    almacen.arbol = { ...almacen.arbol, filiaciones: arbol.filiaciones };
    return null;
  }
  if (resultado.motivo !== "pareja_parentesco") return { motivo: resultado.motivo };
  return { motivo: resultado.motivo, pareja: resultado.pareja!.map(({ id }) => id) };
}

function emparejar(almacen: Almacen, { personaAId, personaBId, tipo, inicio, fin }: Escrituras["anadir_pareja"]): Rechazo<"anadir_pareja"> | null {
  const parejas = almacen.parejas ?? [];
  const entrada = { tipo, inicio: inicio ?? "", fin: fin ?? "" };
  const pedido = { personaId: personaAId, elegidaId: personaBId, entrada };
  const resultado = anadirPareja({ ...almacen.arbol, parejas }, pedido, fechaEnMadrid(new Date()));
  if (resultado.ok) {
    almacen.parejas = [...parejas, { id: leerParejaId(crypto.randomUUID())!, ...resultado.datos }];
    return null;
  }
  if (resultado.motivo === "datos_no_validos") return { motivo: resultado.motivo, errores: resultado.errores };
  // Como Postgres, que no distingue cuál de las dos fichas falta
  return { motivo: resultado.motivo === "persona_no_disponible" ? "ficha_no_disponible" : resultado.motivo };
}

function cambiarRelacion(almacen: Almacen, { id, tipo, inicio, fin }: Escrituras["cambiar_pareja"]): Rechazo<"cambiar_pareja"> | null {
  const parejas = almacen.parejas ?? [];
  // Quien guarda no dice desde qué ficha: vale la de cualquiera de las dos
  const personaId = parejas.find((pareja) => pareja.id === id)?.personaAId ?? null;
  const entrada = { tipo, inicio: inicio ?? "", fin: fin ?? "" };
  const pedido = { personaId, parejaId: id, entrada };
  const resultado = cambiarPareja({ ...almacen.arbol, parejas }, pedido, fechaEnMadrid(new Date()));
  if (resultado.ok) {
    almacen.parejas = parejas.map((pareja) => (pareja.id === id ? { ...pareja, ...resultado.datos } : pareja));
    return null;
  }
  if (resultado.motivo === "datos_no_validos") return { motivo: resultado.motivo, errores: resultado.errores };
  // Sin pareja no hay ficha desde la que mirar: lo que falta es la pareja
  return { motivo: "pareja_no_disponible" };
}

function desemparejar(almacen: Almacen, { id }: Escrituras["quitar_pareja"]): Rechazo<"quitar_pareja"> | null {
  const parejas = almacen.parejas ?? [];
  const quedan = parejas.filter((pareja) => pareja.id !== id);
  if (quedan.length === parejas.length) return { motivo: "pareja_no_disponible" };
  almacen.parejas = quedan;
  return null;
}

const ESCRIBIR: { [T in TipoDeEscritura]: (almacen: Almacen, dato: Escrituras[T]) => Rechazo<T> | null } = {
  crear_persona: (almacen, persona) => cambiar(almacen, anadirPersona(almacen.arbol, persona)),
  editar_persona: editar,
  anadir_filiacion: vincular,
  quitar_filiacion: (almacen, filiacion) => cambiar(almacen, quitarProgenitor(almacen.arbol, filiacion)),
  anadir_pareja: emparejar,
  cambiar_pareja: cambiarRelacion,
  quitar_pareja: desemparejar,
  renombrar: (almacen, nombre) => {
    almacen.nombre = nombre;
    return null;
  },
};

function escribir<T extends TipoDeEscritura>(almacen: Almacen, { tipo, dato }: Escritura<T>): Rechazo<T> | null {
  return ESCRIBIR[tipo](almacen, dato);
}

function abrirAlmacen(almacen: Almacen, arbolId: ArbolId) {
  if (!almacen.sesion) return "sin_sesion";
  if (arbolId !== almacen.id) return "arbol_no_disponible";
  const { nombre, rol, arbol } = almacen;
  return { nombre, rol, arbol };
}

export function createInMemoryArbolRepository(almacen: Almacen): ArbolRepository {
  return {
    async haySesion() {
      return almacen.sesion;
    },
    async abrir(arbolId) {
      return abrirAlmacen(almacen, arbolId);
    },
    async abrirConParejas(arbolId) {
      const apertura = abrirAlmacen(almacen, arbolId);
      if (typeof apertura === "string") return apertura;
      return { ...apertura, arbol: { ...apertura.arbol, parejas: almacen.parejas ?? [] } };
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
