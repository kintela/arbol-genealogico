const FORMATO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** En minúsculas, que es como los devuelve Postgres. */
export function esUuid(texto: string): boolean {
  return FORMATO.test(texto);
}
