/** Las palabras de un texto, sin los espacios, barras y puntos sueltos que las separan (RF-2). */
const palabras = (texto: string) => texto.split(/[\s/]+/).filter((palabra) => !/^\.*$/.test(palabra));

const conLetras = (lista: readonly string[]) => lista.filter((palabra) => !/^[.-]*$/.test(palabra));

const comparables = (texto: string) => conLetras(palabras(texto)).map((p) => p.toLocaleLowerCase("es"));

// Lo que puede formar parte de un apellido: nada de cifras ni paréntesis
const DE_APELLIDO = /^[\p{L}'’.-]+$/u;

type Nombre = { readonly nombre: string; readonly apellidos: string };

/** Lo que el dibujo pone de más, si empieza igual que el listado; `null` si lo contradice o no pone nada más. */
function anadido(listado: Nombre, dibujo: string): string[] | null {
  const delListado = comparables(`${listado.nombre} ${listado.apellidos}`);
  const delDibujo = comparables(dibujo);
  const empiezaIgual = delListado.every((palabra, i) => palabra === delDibujo[i]);
  return empiezaIgual && delDibujo.length > delListado.length ? delDibujo.slice(delListado.length) : null;
}

/** Parte el texto del dibujo detrás de tantas palabras como tiene el nombre. */
function separar(dibujo: string, nombre: string): Nombre {
  const todas = palabras(dibujo);
  const ultima = conLetras(todas)[comparables(nombre).length - 1] ?? "";
  const corte = todas.indexOf(ultima) + 1;
  return { nombre: todas.slice(0, corte).join(" "), apellidos: todas.slice(corte).join(" ") };
}

export type Contraste =
  | { readonly tipo: "iguales" }
  | ({ readonly tipo: "del dibujo" } & Nombre)
  | { readonly tipo: "duda"; readonly detalle: string };

/** Qué nombre vale cuando el listado y el dibujo se contrastan. No se deduce nada que no esté escrito. */
export function contrastarNombre(listado: Nombre, dibujo: string): Contraste {
  const delListado = `${listado.nombre} ${listado.apellidos}`.trim();
  if (comparables(delListado).join(" ") === comparables(dibujo).join(" ")) return { tipo: "iguales" };
  const detras = anadido(listado, dibujo);
  // Sin apellidos en el listado, lo añadido podría ser el resto de un nombre compuesto
  const seguro = comparables(listado.apellidos).length > 0 && detras?.every((p) => DE_APELLIDO.test(p));
  if (detras && seguro) return { tipo: "del dibujo", ...separar(dibujo, listado.nombre) };
  const motivo = detras
    ? " El dibujo añade algo al final que no se puede separar con seguridad en nombre y apellidos."
    : "";
  const detalle = `¿Cómo se llama? El listado pone «${delListado}» y el dibujo «${dibujo}».${motivo} Se propone lo del listado.`;
  return { tipo: "duda", detalle };
}
