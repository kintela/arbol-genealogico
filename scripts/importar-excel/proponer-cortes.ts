// Dónde partir un nombre que lleva dentro los apellidos. Es una propuesta: la confirma el usuario.
import { comparable, unidades } from "./apellidos";
import type { FichaPropuesta } from "./fichas";
import type { Referencia } from "./tipos";

export type Corte = { readonly actual: string; readonly nombre: string; readonly apellidos: string };

type Conocido = { readonly apellidos: ReadonlySet<string>; readonly deNombre: ReadonlySet<string> };

/** Los apellidos escritos en otras fichas y las primeras palabras de los nombres, que son nombres de pila. */
function conocidoEn(personas: readonly FichaPropuesta[]): Conocido {
  const apellidos = personas.flatMap((p) => unidades(p.apellidos));
  return {
    // De un apellido con guion valen también sus partes
    apellidos: new Set(apellidos.flatMap((a) => [a, ...a.split("-")]).map(comparable)),
    deNombre: new Set(personas.flatMap((p) => unidades(p.nombre).slice(0, 1)).map(comparable)),
  };
}

function cortar(nombre: string, { apellidos, deNombre }: Conocido): Corte | null {
  const todas = unidades(nombre);
  const esApellido = (unidad: string) =>
    !deNombre.has(comparable(unidad)) && [unidad, ...unidad.split("-")].some((u) => apellidos.has(comparable(u)));
  const desde = todas.findIndex((unidad, i) => i > 0 && esApellido(unidad));
  if (desde < 0) return null;
  // Con solo el último reconocido, lo de delante podría ser el primer apellido
  const dudoso = desde > 1 && desde === todas.length - 1 && !deNombre.has(comparable(todas[desde - 1]!));
  if (dudoso) return null;
  return { actual: nombre, nombre: todas.slice(0, desde).join(" "), apellidos: todas.slice(desde).join(" ") };
}

export function proponerCortes(personas: readonly FichaPropuesta[]): ReadonlyMap<Referencia, Corte> {
  const conocido = conocidoEn(personas);
  return new Map(
    personas.flatMap((p) => {
      const corte = p.apellidos ? null : cortar(p.nombre, conocido);
      return corte ? [[p.ref, corte] as const] : [];
    }),
  );
}
