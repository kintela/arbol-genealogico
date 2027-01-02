import { existsSync, lstatSync, readlinkSync, realpathSync } from "node:fs";
import path from "node:path";
import { ErrorDeImportacion } from "./errores";

const SINCRONIZADAS = /\/(CloudStorage|Mobile Documents|OneDrive[^/]*|Dropbox[^/]*|Google ?Drive|iCloud Drive)(\/|$)/i;

const esEnlace = (ruta: string) => lstatSync(ruta, { throwIfNoEntry: false })?.isSymbolicLink() ?? false;

/** La ruta de verdad, siguiendo enlaces, también si lo último todavía no existe. */
function rutaReal(ruta: string): string {
  if (existsSync(ruta)) return realpathSync.native(ruta);
  const padre = path.dirname(ruta);
  if (esEnlace(ruta)) return rutaReal(path.resolve(padre, readlinkSync(ruta)));
  return path.join(rutaReal(padre), path.basename(ruta));
}

function estaDentro(ruta: string, carpeta: string): boolean {
  const relativa = path.relative(carpeta, ruta);
  return relativa !== ".." && !relativa.startsWith(`..${path.sep}`) && !path.isAbsolute(relativa);
}

/** La carpeta de salida, con su ruta de verdad. No puede estar en el repositorio, que es público (RF-27). */
export function comprobarCarpeta(carpeta: string, repositorio: string): string {
  const real = rutaReal(path.resolve(carpeta));
  if (estaDentro(real, rutaReal(path.resolve(repositorio)))) {
    throw new ErrorDeImportacion("La carpeta está dentro del repositorio.");
  }
  return real;
}

/** Ni el Excel ni la carpeta de salida pueden estar en el repositorio, que es público (RF-27). */
export function comprobarRutas(rutas: { excel: string; carpeta: string; repositorio: string }) {
  const repositorio = rutaReal(path.resolve(rutas.repositorio));
  const excel = rutaReal(path.resolve(rutas.excel));
  if (!existsSync(excel)) throw new ErrorDeImportacion("No se encuentra el Excel.");
  if (estaDentro(excel, repositorio)) throw new ErrorDeImportacion("El Excel está dentro del repositorio.");
  return { excel, carpeta: comprobarCarpeta(rutas.carpeta, repositorio) };
}

export const pareceSincronizada = (ruta: string) => SINCRONIZADAS.test(ruta);
