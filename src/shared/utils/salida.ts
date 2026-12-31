let saliendo = false;

/**
 * Carga completa de otra dirección. Deja constancia porque el navegador corta las descargas que queden
 * a medias, y Safari las da por fallidas (#20).
 */
export function salirA(destino: string): void {
  saliendo = true;
  window.location.assign(destino);
}

export const estaSaliendo = (): boolean => saliendo;
