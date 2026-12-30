import type { SetAllCookies } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { crearClienteCon } from "@/lib/supabase/server";
import { leerSesion } from "@/lib/supabase/sesion";
import { destinoDelProxy, esLectura } from "@/shared/utils/rutas";

/** En la petición, para que la pantalla vea el token nuevo; en la respuesta, para el navegador. */
function conCookies(request: NextRequest, escrituras: Parameters<SetAllCookies>[]): NextResponse {
  const cookies = escrituras.flatMap(([list]) => list);
  cookies.forEach(({ name, value }) => request.cookies.set(name, value));
  const response = NextResponse.next({ request });
  cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
  escrituras.flatMap(([, headers]) => Object.entries(headers)).forEach(([name, value]) => response.headers.set(name, value));
  return response;
}

/** Renueva el token, porque los Server Components no pueden escribir cookies. */
export async function proxy(request: NextRequest) {
  const escrituras: Parameters<SetAllCookies>[] = [];
  const sesion = await leerSesion(
    crearClienteCon({
      getAll: () => request.cookies.getAll(),
      setAll: (list, headers) => void escrituras.push([list, headers]),
    }),
  );
  // Si Auth no ha podido confirmar la sesión, no se borra: un token recién renovado sí se guarda.
  // En un envío tampoco: borrar cookies hace que Next repinte la pantalla y se pierda lo escrito (RF-48).
  // Se borran en la siguiente pantalla que se abra.
  const soloConValor = sesion.estado === "desconocida" || !esLectura(request.method);
  const guardar = soloConValor ? escrituras.filter(([list]) => list.some(({ value }) => value)) : escrituras;
  const response = conCookies(request, guardar);
  const { pathname: ruta, search: busqueda } = request.nextUrl;
  const destino = destinoDelProxy({ metodo: request.method, ruta, busqueda }, sesion.estado);
  if (!destino) return response;
  const redireccion = NextResponse.redirect(new URL(destino, request.url));
  response.cookies.getAll().forEach((cookie) => redireccion.cookies.set(cookie));
  return redireccion;
}

export const config = {
  // Todo menos los ficheros estáticos: ni tienen sesión ni deben gastar una consulta a Auth.
  matcher: ["/((?!_next/static|_next/image|.*\\.(?:ico|png|jpg|jpeg|svg|webp|txt|xml)$).*)"],
};
