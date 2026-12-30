import { leerCampo, leerTexto } from "@/shared/utils/formulario";
import { leerArbolId } from "../domain/arbol-id";
import type { EntradaPersona } from "../domain/persona";
import { leerPersonaId } from "../domain/persona-id";

export function leerEntradaPersona(datos: unknown): EntradaPersona {
  return {
    nombre: leerCampo(datos, "nombre"),
    apellidos: leerCampo(datos, "apellidos"),
    nacimiento: leerCampo(datos, "nacimiento"),
    defuncion: leerCampo(datos, "defuncion"),
  };
}

/** El id tal como llega del navegador, que puede no ser ni texto. */
export function leerIdDePersona(id: unknown) {
  return leerPersonaId(leerTexto(id));
}

export function leerIdDeArbol(id: unknown) {
  return leerArbolId(leerTexto(id));
}
