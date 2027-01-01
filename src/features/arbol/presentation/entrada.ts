import { leerCampo, leerTexto } from "@/shared/utils/formulario";
import { leerArbolId } from "../domain/arbol-id";
import type { EntradaPareja } from "../domain/pareja";
import { leerParejaId } from "../domain/pareja-id";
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

export function leerIdDePareja(datos: unknown) {
  return leerParejaId(leerCampo(datos, "parejaId"));
}

export function leerEntradaPareja(datos: unknown): EntradaPareja {
  return { tipo: leerCampo(datos, "tipo"), inicio: leerCampo(datos, "inicio"), fin: leerCampo(datos, "fin") };
}

/** La persona elegida: `undefined` si no se ha elegido a nadie y `null` si el id está mal formado. */
export function leerElegida(datos: unknown) {
  const texto = leerCampo(datos, "elegidaId");
  return texto ? leerPersonaId(texto) : undefined;
}
