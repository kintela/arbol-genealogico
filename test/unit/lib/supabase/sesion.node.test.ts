import { createClient } from "@supabase/supabase-js";
import { http, HttpResponse } from "msw";
import { cookies } from "next/headers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { leerSesion, usuarioActual } from "@/lib/supabase/sesion";
import { server } from "../../../msw/server";
import { almacenDeCookies, AUTH, clienteConSesion, cookieDeAna, ID_DE_ANA, SUPABASE } from "../../../utils/auth";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));

describe("leerSesion si Auth no responde", () => {
  it.each([
    ["la red falla", () => HttpResponse.error()],
    ["responde 503", () => HttpResponse.json({ msg: "no disponible" }, { status: 503 })],
    ["responde algo que no es de Auth", () => new HttpResponse("<html></html>", { status: 505 })],
    ["rechaza por cupo", () => HttpResponse.json({ code: "over_request_rate_limit", msg: "despacio" }, { status: 429 })],
  ])("cuando %s, la sesión es desconocida y no cerrada", async (_caso, respuesta) => {
    server.use(http.get(`${AUTH}/user`, respuesta));

    await expect(leerSesion(await clienteConSesion())).resolves.toMatchObject({ estado: "desconocida" });
  });
});

describe("leerSesion con una sesión que ya no vale (RF-11)", () => {
  it.each([
    ["la cuenta se ha borrado", 403, "user_not_found"],
    ["la sesión se ha cerrado en Auth", 403, "session_not_found"],
    ["el token no es válido", 401, "bad_jwt"],
  ])("cuando %s, es como no tener sesión", async (_caso, status, code) => {
    server.use(http.get(`${AUTH}/user`, () => HttpResponse.json({ code, msg: code }, { status })));

    await expect(leerSesion(await clienteConSesion())).resolves.toEqual({ estado: "cerrada" });
  });

  it("sin sesión guardada no pregunta a nadie y es cerrada", async () => {
    await expect(leerSesion(createClient(SUPABASE, "clave-publica-ficticia"))).resolves.toEqual({ estado: "cerrada" });
  });

  it("con una sesión válida da el id del usuario", async () => {
    server.use(http.get(`${AUTH}/user`, () => HttpResponse.json({ id: ID_DE_ANA })));

    await expect(leerSesion(await clienteConSesion())).resolves.toEqual({ estado: "abierta", usuarioId: ID_DE_ANA });
  });
});

describe("usuarioActual", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", SUPABASE);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "clave-publica-ficticia");
  });
  afterEach(() => vi.unstubAllEnvs());

  const conCookie = () => vi.mocked(cookies).mockResolvedValue(almacenDeCookies([cookieDeAna()]));

  it("da el id de quien tiene la sesión", async () => {
    conCookie();
    server.use(http.get(`${AUTH}/user`, () => HttpResponse.json({ id: ID_DE_ANA })));

    await expect(usuarioActual()).resolves.toBe(ID_DE_ANA);
  });

  it("sin sesión da null", async () => {
    vi.mocked(cookies).mockResolvedValue(almacenDeCookies([]));

    await expect(usuarioActual()).resolves.toBeNull();
  });

  it("si Auth no responde, lanza en vez de dar null", async () => {
    conCookie();
    server.use(http.get(`${AUTH}/user`, () => HttpResponse.json({}, { status: 503 })));

    await expect(usuarioActual()).rejects.toMatchObject({ name: "AuthRetryableFetchError" });
  });
});

describe("el cliente de cookies si la renovación no puede contestar (RF-36)", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", SUPABASE);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "clave-publica-ficticia");
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ["agota el cupo", 429, false],
    ["falla en el servidor", 505, false],
    ["rechaza el token", 400, true],
  ])("si %s (%i), borra la sesión: %s", async (_caso, status, borra) => {
    const set = vi.fn();
    vi.mocked(cookies).mockResolvedValue({ ...almacenDeCookies([cookieDeAna({ caducada: true })]), set });
    server.use(http.post(`${AUTH}/token`, () => HttpResponse.json({ code: status, msg: "fallo" }, { status })));

    await usuarioActual().catch(() => {});

    expect(set.mock.calls.some(([, valor]) => valor === "")).toBe(borra);
  });
});
