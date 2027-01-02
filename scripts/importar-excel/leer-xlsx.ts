import { execFileSync } from "node:child_process";
import { ErrorDeImportacion } from "./errores";

const LIMITE_DE_SALIDA = 256 * 1024 * 1024;

const unzip = (argumentos: readonly string[]) =>
  execFileSync("/usr/bin/unzip", argumentos, { encoding: "utf8", maxBuffer: LIMITE_DE_SALIDA, stdio: ["ignore", "pipe", "ignore"] });

function intentar(argumentos: readonly string[], mensaje: string): string {
  try {
    return unzip(argumentos);
  } catch {
    // El error de unzip lleva la ruta del fichero: no se propaga (RF-28)
    throw new ErrorDeImportacion(mensaje);
  }
}

/** El XML de las partes del .xlsx que hacen falta (P3). */
export function leerXlsx(ruta: string) {
  const presentes = new Set(intentar(["-Z1", ruta], "El fichero no es un Excel.").split("\n"));
  const parte = (nombre: string) => (presentes.has(nombre) ? unzip(["-p", ruta, nombre]) : "");
  const obligatoria = (nombre: string, mensaje: string) => {
    if (!presentes.has(nombre)) throw new ErrorDeImportacion(mensaje);
    return parte(nombre);
  };
  return {
    celdas: obligatoria("xl/worksheets/sheet1.xml", "Falta la pestaña del dibujo."),
    listado: obligatoria("xl/worksheets/sheet2.xml", "Falta la pestaña del listado."),
    dibujo: obligatoria("xl/drawings/drawing1.xml", "La primera pestaña no tiene dibujo."),
    textos: parte("xl/sharedStrings.xml"),
    estilos: parte("xl/styles.xml"),
  };
}

export type PartesXlsx = ReturnType<typeof leerXlsx>;
