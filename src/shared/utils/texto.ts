/**
 * Un carácter es un punto de código Unicode, como en `char_length` de Postgres (RF-52).
 * `texto.length` cuenta unidades UTF-16: un emoji valdría 2.
 */
export function contarCaracteres(texto: string): number {
  return Array.from(texto).length;
}
