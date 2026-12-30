const MIS_ARBOLES = "/arboles";
/** «Mis árboles», los árboles y los enlaces de la versión anterior (`/personas`): piden sesión y se puede volver a ellas. */
const PRIVADA = /^\/(arboles|personas)(\/|$)/;
/** Solo sirve para resolver la ruta como lo haría el navegador: `.invalid` no existe nunca. */
const PROPIA = "https://aplicacion.invalid";

/**
 * A dónde se vuelve tras entrar. `volver` llega de la dirección y lo puede escribir cualquiera:
 * solo se acepta una pantalla de «Mis árboles» o de un árbol de esta aplicación (RF-11).
 */
export function rutaDeVuelta(volver: string): string {
  if (!volver.startsWith("/") || !URL.canParse(volver, PROPIA)) return MIS_ARBOLES;
  const { origin, pathname, search, hash } = new URL(volver, PROPIA);
  return origin === PROPIA && PRIVADA.test(pathname) ? `${pathname}${search}${hash}` : MIS_ARBOLES;
}

export type EstadoDeSesion = "abierta" | "cerrada" | "desconocida";

const DE_VISITANTE = new Set(["/entrar", "/registro"]);
const LECTURAS = new Set(["GET", "HEAD"]);

/** Abrir una pantalla, frente a enviar algo. */
export const esLectura = (metodo: string): boolean => LECTURAS.has(metodo);

/** A dónde manda el proxy una petición, o `null` si la deja pasar (RF-11, RF-37). */
export function destinoDelProxy(
  { metodo, ruta, busqueda }: { metodo: string; ruta: string; busqueda: string },
  sesion: EstadoDeSesion,
): string | null {
  if (!esLectura(metodo) || sesion === "desconocida") return null;
  if (sesion === "abierta") return DE_VISITANTE.has(ruta) ? MIS_ARBOLES : null;
  return PRIVADA.test(ruta) ? `/entrar?volver=${encodeURIComponent(ruta + busqueda)}` : null;
}
