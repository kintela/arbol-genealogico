/** Quita los campos sin error, para que un objeto de errores vacío no tenga claves. */
export function sinVacios<T extends object>(campos: T): { [campo in keyof T]?: NonNullable<T[campo]> } {
  return Object.fromEntries(Object.entries(campos).filter(([, motivo]) => motivo)) as { [campo in keyof T]?: NonNullable<T[campo]> };
}
