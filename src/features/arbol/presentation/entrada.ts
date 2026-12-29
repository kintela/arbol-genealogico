import type { EntradaPersona } from "../domain/persona";

/** Lo que llega a una Server Action lo decide quien hace la petición: lo que no sea texto cuenta como vacío. */
export function leerTexto(valor: unknown): string {
  return typeof valor === "string" ? valor : "";
}

export function leerCampo(datos: unknown, campo: string): string {
  return datos instanceof FormData ? leerTexto(datos.get(campo)) : "";
}

export function leerEntradaPersona(datos: unknown): EntradaPersona {
  return {
    nombre: leerCampo(datos, "nombre"),
    apellidos: leerCampo(datos, "apellidos"),
    nacimiento: leerCampo(datos, "nacimiento"),
    defuncion: leerCampo(datos, "defuncion"),
  };
}
