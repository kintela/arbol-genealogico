/**
 * Lo que llega a una Server Action lo decide quien hace la petición: lo que no sea texto cuenta como vacío,
 * y también un texto con el carácter nulo, que Postgres no admite.
 */
export function leerTexto(valor: unknown): string {
  return typeof valor === "string" && !valor.includes("\u0000") ? valor : "";
}

export function leerCampo(datos: unknown, campo: string): string {
  return datos instanceof FormData ? leerTexto(datos.get(campo)) : "";
}
