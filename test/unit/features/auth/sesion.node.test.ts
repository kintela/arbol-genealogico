import { http, HttpResponse } from "msw";
import { cookies, headers } from "next/headers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Email } from "@/features/auth/domain/email";
import { cerrarSesion, iniciarSesion } from "@/features/auth/sesion";
import { reportError } from "@/shared/observability/report";
import { classifyError, factsOf } from "@/shared/observability/errors";
import { trackBusinessMetric } from "@/shared/observability/track";
import { server } from "../../../msw/server";
import { AUTH, cookieDeAna, sesionDeAna, SUPABASE } from "../../../utils/auth";

vi.mock("next/headers", () => ({ headers: vi.fn(), cookies: vi.fn() }));
vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trackBusinessMetric: vi.fn() }));

// Datos ficticios de los ejemplos de la spec.
const ANA = "ana@example.com" as Email;
const CONTRASENA = "robles-1867";

let peticiones: string[];
let cookiesEscritas: ReturnType<typeof vi.fn>;

function anotar({ request }: { request: Request }) {
  const { pathname, search } = new URL(request.url);
  peticiones.push(`${request.method} ${pathname}${search}`);
}

function conCookies(lista: { name: string; value: string }[]) {
  cookiesEscritas = vi.fn();
  vi.mocked(cookies).mockResolvedValue({ getAll: () => lista, set: cookiesEscritas } as unknown as Awaited<ReturnType<typeof cookies>>);
}

beforeEach(() => {
  peticiones = [];
  vi.mocked(headers).mockResolvedValue(new Headers());
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", SUPABASE);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "clave-publica-ficticia");
  vi.stubEnv("SUPABASE_SECRET_KEY", "clave-secreta-ficticia");
  conCookies([]);
  server.events.on("request:start", anotar);
});
afterEach(() => {
  server.events.removeListener("request:start", anotar);
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

const cuentaCompleta = (completa: boolean) =>
  server.use(http.post(`${SUPABASE}/rest/v1/rpc/mi_cuenta_completa`, () => HttpResponse.json(completa)));

/** Auth acepta las credenciales. */
function authAcepta() {
  server.use(
    http.post(`${AUTH}/token`, () => HttpResponse.json(sesionDeAna())),
    http.get(`${AUTH}/user`, () => HttpResponse.json(sesionDeAna().user)),
  );
  cuentaCompleta(true);
}

describe("iniciarSesion (RF-6)", () => {
  it("con una cuenta completa escribe las cookies de la sesión", async () => {
    authAcepta();

    expect(await iniciarSesion(ANA, CONTRASENA)).toEqual({ ok: true });

    expect(peticiones).toEqual(["POST /auth/v1/token?grant_type=password", "POST /rest/v1/rpc/mi_cuenta_completa", "GET /auth/v1/user"]);
    expect(cookiesEscritas).toHaveBeenCalledWith(expect.stringContaining("auth-token"), expect.stringMatching(/^base64-/), expect.anything());
    expect(trackBusinessMetric).toHaveBeenCalledWith("auth.sesion", 1, { resultado: "iniciada" });
  });
});

const rechazoDeAuth = (status: number, error_code: string) =>
  server.use(http.post(`${AUTH}/token`, () => HttpResponse.json({ code: status, error_code, msg: "fallo" }, { status })));

const RECHAZOS = [
  ["no hay cuenta o la contraseña no es la suya (RF-7)", () => rechazoDeAuth(400, "invalid_credentials")],
  ["la cuenta no ha confirmado el correo (RF-8)", () => rechazoDeAuth(400, "email_not_confirmed")],
  [
    "la cuenta está pendiente aunque su contraseña sirva (RF-8)",
    () => {
      authAcepta();
      cuentaCompleta(false);
      server.use(http.post(`${AUTH}/logout`, () => new HttpResponse(null, { status: 204 })));
    },
  ],
] as const;

/** Lo que tarda en responder, con el reloj simulado. */
async function conReloj<T>(operacion: () => Promise<T>) {
  vi.useFakeTimers({ toFake: ["Date", "setTimeout"] });
  const inicio = Date.now();
  let resuelto: { resultado: T; tardanza: number } | undefined;
  void operacion().then((resultado) => (resuelto = { resultado, tardanza: Date.now() - inicio }));
  await vi.waitFor(async () => {
    await vi.advanceTimersByTimeAsync(50);
    expect(resuelto).toBeDefined();
  });
  return resuelto!;
}

describe("un inicio de sesión que no procede", () => {
  it.each(RECHAZOS)("si %s: el mismo resultado, sin cookies y tras 1 segundo como poco", async (_caso, preparar) => {
    preparar();

    const { resultado, tardanza } = await conReloj(() => iniciarSesion(ANA, CONTRASENA));

    expect(resultado).toEqual({ ok: false, motivo: "credenciales" });
    expect(tardanza).toBeGreaterThanOrEqual(1000);
    expect(cookiesEscritas).not.toHaveBeenCalled();
    expect(reportError).not.toHaveBeenCalled();
    expect(trackBusinessMetric).toHaveBeenCalledWith("auth.sesion", 1, { resultado: "credenciales" });
  });

  it("a una cuenta pendiente le cierra la sesión que Auth acababa de abrir, solo esa (P10)", async () => {
    authAcepta();
    cuentaCompleta(false);
    server.use(http.post(`${AUTH}/logout`, () => new HttpResponse(null, { status: 204 })));

    await conReloj(() => iniciarSesion(ANA, CONTRASENA));

    expect(peticiones).toContain("POST /auth/v1/logout?scope=local");
  });
});

const reportado = () => vi.mocked(reportError).mock.calls.map(([error]) => error as Error);

describe("demasiados intentos", () => {
  it("pide esperar, sin mirar nada de la cuenta, y lo reporta con severidad baja", async () => {
    rechazoDeAuth(429, "over_request_rate_limit");

    const { resultado, tardanza } = await conReloj(() => iniciarSesion(ANA, CONTRASENA));

    expect(resultado).toEqual({ ok: false, motivo: "limite" });
    expect(tardanza).toBeGreaterThanOrEqual(1000);
    expect(peticiones).toEqual(["POST /auth/v1/token?grant_type=password"]);
    expect(classifyError(factsOf(reportado()[0]))).toMatchObject({ severity: "low" });
    expect(JSON.stringify(reportado().map((error) => error.message))).not.toContain(ANA);
    expect(trackBusinessMetric).toHaveBeenCalledWith("auth.sesion", 1, { resultado: "limite" });
  });
});

describe("si Auth o la base de datos no responden al entrar", () => {
  const caida = () => HttpResponse.json({ msg: "no disponible" }, { status: 503 });

  it.each([
    ["Auth no responde", () => server.use(http.post(`${AUTH}/token`, caida))],
    ["no se puede saber si está completa", () => {
      authAcepta();
      server.use(http.post(`${SUPABASE}/rest/v1/rpc/mi_cuenta_completa`, caida), http.post(`${AUTH}/logout`, () => new HttpResponse(null, { status: 204 })));
    }],
    ["la sesión no se puede guardar", () => {
      authAcepta();
      server.use(http.get(`${AUTH}/user`, caida));
    }],
  ])("si %s, no dice que las credenciales fallen, y lo reporta", async (_caso, preparar) => {
    preparar();

    const { resultado } = await conReloj(() => iniciarSesion(ANA, CONTRASENA));

    expect(resultado).toEqual({ ok: false, motivo: "sin_conexion" });
    expect(reportado()).toHaveLength(1);
    expect(cookiesEscritas).not.toHaveBeenCalled();
    expect(trackBusinessMetric).not.toHaveBeenCalled();
  });
});

describe("un rechazo de Auth que no es de las credenciales", () => {
  it.each([
    ["la clave no vale", () => server.use(http.post(`${AUTH}/token`, () => HttpResponse.json({ message: "Invalid API key" }, { status: 401 }))), "AuthApiError HTTP 401"],
    ["el acceso con contraseña está apagado", () => rechazoDeAuth(422, "email_provider_disabled"), "email_provider_disabled"],
  ])("si %s, no culpa a las credenciales y lo reporta con severidad alta, solo el código", async (_caso, preparar, codigo) => {
    preparar();

    const { resultado, tardanza } = await conReloj(() => iniciarSesion(ANA, CONTRASENA));

    expect(resultado).toEqual({ ok: false, motivo: "sin_conexion" });
    expect(tardanza).toBeGreaterThanOrEqual(1000);
    expect(reportado().map((error) => error.message)).toEqual([codigo]);
    expect(classifyError(factsOf(reportado()[0]))).toMatchObject({ severity: "high" });
  });
});

const salida = (respuesta: () => Response) => server.use(http.post(`${AUTH}/logout`, respuesta));
const revocada = () => new HttpResponse(null, { status: 204 });
const borradas = () => cookiesEscritas.mock.calls.filter(([nombre, valor]) => String(nombre).includes("auth-token") && valor === "");

describe("cerrarSesion (RF-10)", () => {
  it("cierra solo esta sesión y borra sus cookies", async () => {
    conCookies([cookieDeAna()]);
    salida(revocada);

    expect(await cerrarSesion()).toEqual({ ok: true });

    const cierres = peticiones.filter((peticion) => peticion.includes("/logout"));
    expect(cierres.length).toBeGreaterThan(0);
    expect(new Set(cierres)).toEqual(new Set(["POST /auth/v1/logout?scope=local"]));
    expect(borradas()).not.toHaveLength(0);
  });
});

describe("si no se puede confirmar el cierre (RF-51)", () => {
  const caida = () => HttpResponse.json({ msg: "no disponible" }, { status: 503 });
  const sinCupo = () => HttpResponse.json({ code: 429, error_code: "over_request_rate_limit", msg: "despacio" }, { status: 429 });

  it.each([
    ["la red falla al cerrar", () => salida(() => HttpResponse.error()), false],
    ["Auth responde 503", () => salida(caida), false],
    ["la renovación del token agota el cupo", () => server.use(http.post(`${AUTH}/token`, sinCupo)), true],
  ])("si %s, no la da por cerrada, conserva las cookies y lo reporta con severidad baja", async (_caso, preparar, caducada) => {
    conCookies([cookieDeAna({ caducada })]);
    preparar();

    expect(await cerrarSesion()).toEqual({ ok: false });

    expect(cookiesEscritas).not.toHaveBeenCalled();
    expect(classifyError(factsOf(reportado()[0]))).toMatchObject({ severity: "low" });
  });

  it.each([
    ["ya estaba cerrada en Auth", () => salida(() => HttpResponse.json({ code: 403, error_code: "session_not_found", msg: "no" }, { status: 403 }))],
    ["no hay cookies", () => conCookies([])],
  ])("si %s, se da por cerrada", async (_caso, preparar) => {
    conCookies([cookieDeAna()]);
    preparar();

    expect(await cerrarSesion()).toEqual({ ok: true });
    expect(reportError).not.toHaveBeenCalled();
  });
});
