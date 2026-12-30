const ROLES = ["propietario", "editor", "lector"] as const;

export type Rol = (typeof ROLES)[number];

/** `null` es un rol que no conocemos: no permite nada. */
export function leerRol(texto: string): Rol | null {
  return ROLES.find((rol) => rol === texto) ?? null;
}

export function puedeEditarFichas(rol: Rol | null): boolean {
  return rol === "propietario" || rol === "editor";
}

export function puedeRenombrar(rol: Rol | null): boolean {
  return rol === "propietario";
}
