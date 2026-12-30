import { http, HttpResponse } from "msw";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { proxy } from "@/proxy";
import { server } from "../msw/server";
import { AUTH, cookieDeAna, ID_DE_ANA, sesionDeAna, SUPABASE } from "../utils/auth";

const APLICACION = "http://aplicacion.test";
const COOKIE = "sb-supabase-auth-token";

function peticion(ruta: string, { metodo = "GET", conSesion = false, caducada = false, cabeceras = {} } = {}) {
  const request = new NextRequest(`${APLICACION}${ruta}`, { method: metodo, headers: cabeceras });
  const { name, value } = cookieDeAna({ caducada });
  if (conSesion) request.cookies.set(name, value);
  return request;
}

const renovacion = (respuesta: () => Response) => http.post(`${AUTH}/token`, respuesta);
const usuario = (respuesta: () => Response) => http.get(`${AUTH}/user`, respuesta);

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", SUPABASE);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "clave-publica-ficticia");
});
afterEach(() => vi.unstubAllEnvs());

describe("proxy: cookies de sesión (RF-36, P13)", () => {
  beforeEach(() => {
    server.use(
      renovacion(() => HttpResponse.json(sesionDeAna())),
      usuario(() => HttpResponse.json({ id: ID_DE_ANA })),
    );
  });

  const renovar = () => proxy(peticion("/arboles", { conSesion: true, caducada: true }));

  it("la cookie renovada es httpOnly y dura lo máximo que admite el navegador", async () => {
    const cookie = (await renovar()).cookies.get(COOKIE);

    expect(cookie).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/", maxAge: 400 * 24 * 60 * 60 });
  });
});

describe("proxy: la cookie en Vercel y la petición que sigue (P13)", () => {
  beforeEach(() => {
    server.use(
      renovacion(() => HttpResponse.json(sesionDeAna())),
      usuario(() => HttpResponse.json({ id: ID_DE_ANA })),
    );
  });

  const renovar = () => proxy(peticion("/arboles", { conSesion: true, caducada: true }));

  it.each([
    ["", false],
    ["1", true],
  ])("con VERCEL=%j, secure es %s", async (vercel, secure) => {
    vi.stubEnv("VERCEL", vercel);

    expect(Boolean((await renovar()).cookies.get(COOKIE)?.secure)).toBe(secure);
  });

  it("la pantalla recibe el token ya renovado y la respuesta no se guarda en caché", async () => {
    const respuesta = await renovar();

    expect(respuesta.headers.get("x-middleware-request-cookie")).toContain(`${COOKIE}=${respuesta.cookies.get(COOKIE)?.value}`);
    expect(respuesta.headers.get("cache-control")).toContain("no-store");
  });
});

describe("proxy: a dónde va cada petición (RF-11, RF-37)", () => {
  it("sin sesión, una pantalla privada lleva a «Entrar» y recuerda dónde estaba", async () => {
    const respuesta = await proxy(peticion("/arboles/a1?orden=nombre"));

    expect(respuesta.status).toBe(307);
    expect(respuesta.headers.get("location")).toBe(`${APLICACION}/entrar?volver=%2Farboles%2Fa1%3Forden%3Dnombre`);
  });

  it("con sesión, «Entrar» lleva a «Mis árboles» sin perder el token renovado", async () => {
    server.use(renovacion(() => HttpResponse.json(sesionDeAna())), usuario(() => HttpResponse.json({ id: ID_DE_ANA })));

    const respuesta = await proxy(peticion("/entrar?volver=%2Farboles%2Fa1", { conSesion: true, caducada: true }));

    expect(respuesta.headers.get("location")).toBe(`${APLICACION}/arboles`);
    expect(respuesta.cookies.get(COOKIE)?.value).toMatch(/^base64-/);
  });
});

describe("proxy: un POST y Auth caído (RF-36, RF-48)", () => {
  it("un POST sin sesión pasa: responde la acción y el formulario conserva lo escrito", async () => {
    const respuesta = await proxy(peticion("/arboles/a1", { metodo: "POST" }));

    expect(respuesta.headers.get("x-middleware-next")).toBe("1");
  });

  it.each([
    ["Auth no responde", () => server.use(usuario(() => HttpResponse.json({}, { status: 503 }))), false],
    ["la renovación agota el cupo", () => server.use(renovacion(() => HttpResponse.json({ code: "over_request_rate_limit" }, { status: 429 }))), true],
  ])("si %s, deja pasar y no borra la sesión", async (_caso, simular, caducada) => {
    simular();

    const respuesta = await proxy(peticion("/arboles", { conSesion: true, caducada }));

    expect(respuesta.headers.get("x-middleware-next")).toBe("1");
    expect(respuesta.cookies.getAll()).toEqual([]);
  });

  it("si el token se ha renovado y después Auth falla, el nuevo no se pierde", async () => {
    server.use(renovacion(() => HttpResponse.json(sesionDeAna())), usuario(() => HttpResponse.json({}, { status: 503 })));

    const respuesta = await proxy(peticion("/arboles", { conSesion: true, caducada: true }));

    expect(respuesta.cookies.get(COOKIE)?.value).toMatch(/^base64-/);
  });
});

describe("proxy: una sesión que Auth ya no reconoce (RF-11)", () => {
  // La forma de los errores de Auth con la versión de API que pide el cliente.
  const rechazo = (code: string) =>
    usuario(() => HttpResponse.json({ code, message: code }, { status: 403, headers: { "X-Supabase-Api-Version": "2024-01-01" } }));

  it("con la cuenta borrada, lleva a «Entrar»", async () => {
    server.use(rechazo("user_not_found"));

    const respuesta = await proxy(peticion("/arboles", { conSesion: true }));

    expect(respuesta.headers.get("location")).toBe(`${APLICACION}/entrar?volver=%2Farboles`);
  });

  it("con la sesión cerrada en otro sitio, además borra la cookie", async () => {
    server.use(rechazo("session_not_found"));

    const respuesta = await proxy(peticion("/arboles", { conSesion: true }));

    expect(respuesta.cookies.get(COOKIE)).toMatchObject({ value: "", maxAge: 0 });
  });
});

describe("proxy: la página principal y los enlaces antiguos sin sesión (RF-11, RF-37)", () => {
  it.each([
    ["/arboles", "%2Farboles"],
    ["/personas/p1", "%2Fpersonas%2Fp1"],
  ])("%s lleva a «Entrar»", async (ruta, volver) => {
    const respuesta = await proxy(peticion(ruta));

    expect(respuesta.headers.get("location")).toBe(`${APLICACION}/entrar?volver=${volver}`);
  });
});

describe("proxy: un envío con la sesión anulada (RF-48)", () => {
  it("no borra las cookies: hacerlo repintaría la pantalla y se perdería lo escrito", async () => {
    server.use(usuario(() => HttpResponse.json({ code: "session_not_found", message: "x" }, { status: 403, headers: { "X-Supabase-Api-Version": "2024-01-01" } })));

    const respuesta = await proxy(peticion("/arboles/a1", { metodo: "POST", conSesion: true }));

    expect(respuesta.cookies.getAll()).toEqual([]);
  });
});
