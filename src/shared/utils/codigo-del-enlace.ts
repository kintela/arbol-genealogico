const CLAVE = "codigo-del-enlace";
const MARCA = "#codigo=";

type Navegador = {
  location: Pick<Location, "hash" | "origin" | "pathname" | "search" | "reload">;
  history: Pick<History, "replaceState">;
  sessionStorage: Pick<Storage, "getItem" | "setItem" | "removeItem">;
};

/**
 * Saca el código del correo de la dirección (plan 002, P5) y dice si la página se va a cargar otra vez.
 * Hace falta cargarla de nuevo: `history.replaceState` solo lo quita de la barra, y la entrada de rendimiento
 * del documento, que Sentry envía en trazas y replays, conserva la dirección original.
 */
export function apartarCodigo({ history, location, sessionStorage }: Navegador): boolean {
  if (!location.hash.startsWith(MARCA)) return false;
  sessionStorage.setItem(CLAVE, location.hash.slice(MARCA.length));
  // Con el origen delante: una ruta que empiece por «//» se leería como otro dominio.
  history.replaceState(null, "", location.origin + location.pathname + location.search);
  location.reload();
  return true;
}

export const codigoApartado = ({ sessionStorage }: Pick<Navegador, "sessionStorage">): string =>
  sessionStorage.getItem(CLAVE) ?? "";

export const olvidarCodigo = ({ sessionStorage }: Pick<Navegador, "sessionStorage">): void => sessionStorage.removeItem(CLAVE);
