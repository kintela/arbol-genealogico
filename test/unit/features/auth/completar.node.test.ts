import { http, HttpResponse } from "msw";
import { cookies } from "next/headers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Contrasena } from "@/features/auth/domain/contrasena";
import { completarCuenta, comprobarEnlace, mirarEnlace } from "@/features/auth/enlace";
import { reportError } from "@/shared/observability/report";
import { trackBusinessMetric } from "@/shared/observability/track";
import { server } from "../../../msw/server";
import { AUTH, cookieDeAna, sesionDeAna, SUPABASE } from "../../../utils/auth";

vi.mock("next/headers", () => ({ headers: vi.fn(async () => new Headers()), cookies: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn(), flushReports: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trackBusinessMetric: vi.fn() }));

const CODIGO = "codigo-ficticio";

let peticiones: string[];
let cookiesEscritas: ReturnType<typeof vi.fn>;

const anotar = ({ request }: { request: Request }) => void peticiones.push(`${request.method} ${new URL(request.url).pathname}`);

function conCookies(lista: { name: string; value: string }[]) {
  cookiesEscritas = vi.fn();
  vi.mocked(cookies).mockResolvedValue({ getAll: () => lista, set: cookiesEscritas } as unknown as Awaited<ReturnType<typeof cookies>>);
}

const tipoDeEnlace = (tipo: "registro" | "recuperacion" | null) =>
  server.use(http.post(`${SUPABASE}/rest/v1/rpc/tipo_de_enlace`, () => HttpResponse.json(tipo)));

beforeEach(() => {
  peticiones = [];
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", SUPABASE);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "clave-publica-ficticia");
  vi.stubEnv("SUPABASE_SECRET_KEY", "clave-secreta-ficticia");
  conCookies([]);
  tipoDeEnlace("registro");
  server.use(http.get(`${AUTH}/health`, () => HttpResponse.json({})));
  server.events.on("request:start", anotar);
});
afterEach(() => {
  server.events.removeListener("request:start", anotar);
  vi.unstubAllEnvs();
});

describe("comprobarEnlace (RF-8, RF-49)", () => {
  it.each(["registro", "recuperacion"] as const)("con un enlace de %s dice su tipo y solo lo mira: no lo gasta ni toca las cookies", async (tipo) => {
    tipoDeEnlace(tipo);

    expect(await comprobarEnlace(CODIGO)).toEqual({ ok: true, tipo });

    expect(peticiones).toHaveLength(2);
    expect(peticiones).toEqual(expect.arrayContaining(["GET /auth/v1/health", "POST /rest/v1/rpc/tipo_de_enlace"]));
    expect(cookiesEscritas).not.toHaveBeenCalled();
    expect(trackBusinessMetric).toHaveBeenCalledWith("auth.enlace_abierto", 1, { resultado: "valido", tipo });
  });
});

/** Auth contesta que la sesión de las cookies es de Ana. */
const conSesionDeAna = () => {
  conCookies([cookieDeAna()]);
  server.use(http.get(`${AUTH}/user`, () => HttpResponse.json(sesionDeAna().user)));
};

describe("un enlace que no sirve (RF-5)", () => {
  it.each([
    ["sin sesión", () => {}, false],
    ["con una sesión iniciada", conSesionDeAna, true],
  ])("%s: lo dice, y si se puede ir a «Mis árboles»", async (_caso, preparar, conSesion) => {
    preparar();
    tipoDeEnlace(null);

    expect(await comprobarEnlace(CODIGO)).toEqual({ ok: false, motivo: "no_valido", conSesion });

    expect(cookiesEscritas).not.toHaveBeenCalled();
    expect(trackBusinessMetric).toHaveBeenCalledWith("auth.enlace_abierto", 1, { resultado: "no_valido", tipo: "desconocido" });
  });
});

describe("si no se puede comprobar el enlace", () => {
  it("lo reporta y no dice que no sirve", async () => {
    server.use(http.post(`${SUPABASE}/rest/v1/rpc/tipo_de_enlace`, () => HttpResponse.json({ code: "PGRST301", message: "fallo" }, { status: 503 })));

    expect(await comprobarEnlace(CODIGO)).toEqual({ ok: false, motivo: "sin_conexion" });

    expect(vi.mocked(reportError).mock.calls[0]![0]).toMatchObject({ code: "auth.elegir_contrasena", message: "PGRST301" });
    expect(trackBusinessMetric).not.toHaveBeenCalled();
  });
});

describe("si Auth no responde al abrir, aunque la base de datos sí (RF-21, P10)", () => {
  it.each(["registro", null] as const)("con un enlace de tipo %s, no dice si sirve y lo reporta", async (tipo) => {
    tipoDeEnlace(tipo);
    server.use(http.get(`${AUTH}/health`, () => HttpResponse.json({}, { status: 503 })));

    expect(await comprobarEnlace(CODIGO)).toEqual({ ok: false, motivo: "sin_conexion" });

    expect(vi.mocked(reportError).mock.calls[0]![0]).toMatchObject({ name: "HttpError", status: 503 });
    expect(cookiesEscritas).not.toHaveBeenCalled();
    expect(trackBusinessMetric).not.toHaveBeenCalled();
  });
});

describe("si la red no llega a Auth al abrir (RF-21)", () => {
  it("lo mismo: no hay conexión", async () => {
    server.use(http.get(`${AUTH}/health`, () => HttpResponse.error()));

    expect(await comprobarEnlace(CODIGO)).toEqual({ ok: false, motivo: "sin_conexion" });

    expect(trackBusinessMetric).not.toHaveBeenCalled();
  });
});

describe("si al abrir se rechaza por demasiados intentos (RF-24)", () => {
  it.each([
    ["Auth", () => http.get(`${AUTH}/health`, () => HttpResponse.json({}, { status: 429 }))],
    ["la base de datos", () => http.post(`${SUPABASE}/rest/v1/rpc/tipo_de_enlace`, () => HttpResponse.json({}, { status: 429 }))],
  ])("de %s: pide esperar, sin decir que no sirva, y lo reporta con severidad baja", async (_caso, limitado) => {
    server.use(limitado());

    expect(await comprobarEnlace(CODIGO)).toEqual({ ok: false, motivo: "limite" });

    expect(vi.mocked(reportError).mock.calls.map(([error]) => error)).toEqual([expect.objectContaining({ name: "HttpError", status: 429 })]);
    expect(cookiesEscritas).not.toHaveBeenCalled();
    expect(trackBusinessMetric).not.toHaveBeenCalled();
  });
});

// Dato ficticio de los ejemplos de la spec.
const NUEVA = "robles-1867" as Contrasena;

/** Auth acepta el código y la contraseña, y da la sesión de Eva (simulada con la de Ana). */
function authAcepta() {
  server.use(
    http.post(`${AUTH}/verify`, () => HttpResponse.json(sesionDeAna())),
    http.put(`${AUTH}/user`, () => HttpResponse.json(sesionDeAna().user)),
    http.get(`${AUTH}/user`, () => HttpResponse.json(sesionDeAna().user)),
  );
}

const completar = async () => completarCuenta({ codigo: CODIGO, contrasena: NUEVA }, await mirarEnlace(CODIGO));

describe("completarCuenta (RF-4)", () => {
  it("mira, gasta el enlace, guarda la contraseña y solo al final escribe las cookies", async () => {
    authAcepta();

    expect(await completar()).toEqual({ ok: true, destino: "/arboles" });

    expect(peticiones).toEqual([
      "POST /rest/v1/rpc/tipo_de_enlace",
      "POST /auth/v1/verify",
      "PUT /auth/v1/user",
      "GET /auth/v1/user",
    ]);
    expect(cookiesEscritas).toHaveBeenCalledWith(expect.stringContaining("auth-token"), expect.any(String), expect.anything());
    expect(trackBusinessMetric).toHaveBeenCalledWith("auth.cuenta_completada");
  });
});

const auth = (metodo: "post" | "put" | "get", ruta: string, status: number, error_code: string) =>
  server.use(http[metodo](`${AUTH}/${ruta}`, () => HttpResponse.json({ code: status, error_code, msg: "fallo" }, { status })));

const reportado = () => vi.mocked(reportError).mock.calls.map(([error]) => (error as Error).message);

describe("si el enlace caduca entre abrirlo y guardar (RF-5)", () => {
  it("ya no está vigente: no llama a Auth para gastarlo", async () => {
    tipoDeEnlace(null);

    expect(await completar()).toEqual({ ok: false, motivo: "no_valido", conSesion: false });

    expect(peticiones).toEqual(["POST /rest/v1/rpc/tipo_de_enlace"]);
    expect(cookiesEscritas).not.toHaveBeenCalled();
  });

  // Una cuenta completa no se «completa» otra vez: su contraseña se cambia por otro camino (P11).
  it("un enlace de recuperación no sirve para completar el registro: no lo gasta", async () => {
    tipoDeEnlace("recuperacion");

    expect(await completar()).toEqual({ ok: false, motivo: "no_valido", conSesion: false });

    expect(peticiones).toEqual(["POST /rest/v1/rpc/tipo_de_enlace"]);
    expect(cookiesEscritas).not.toHaveBeenCalled();
  });

  it("Auth lo rechaza al gastarlo: lo mismo, sin reportarlo", async () => {
    auth("post", "verify", 403, "otp_expired");

    expect(await completar()).toEqual({ ok: false, motivo: "no_valido", conSesion: false });

    expect(cookiesEscritas).not.toHaveBeenCalled();
    expect(reportError).not.toHaveBeenCalled();
    expect(trackBusinessMetric).not.toHaveBeenCalled();
  });

  it("si no se puede saber si está vigente, no lo gasta", async () => {
    server.use(http.post(`${SUPABASE}/rest/v1/rpc/tipo_de_enlace`, () => HttpResponse.json({ code: "PGRST301" }, { status: 503 })));

    expect(await completar()).toEqual({ ok: false, motivo: "sin_conexion" });

    expect(peticiones).toHaveLength(1);
  });

  it.each([
    ["Auth falla", 500, "unexpected_failure"],
    ["se ha agotado el cupo", 429, "over_request_rate_limit"],
  ])("si al gastarlo %s, no dice que no sirve y lo reporta", async (_caso, status, codigo) => {
    auth("post", "verify", status, codigo);

    expect(await completar()).toEqual({ ok: false, motivo: "sin_conexion" });

    expect(reportado()).toHaveLength(1);
    expect(cookiesEscritas).not.toHaveBeenCalled();
  });
});

describe("un fallo con el enlace ya gastado (P8)", () => {
  it("si la contraseña no se guarda, lo dice y no toca las cookies", async () => {
    conSesionDeAna();
    server.use(http.post(`${AUTH}/verify`, () => HttpResponse.json(sesionDeAna())));
    auth("put", "user", 422, "weak_password");

    expect(await completar()).toEqual({ ok: false, motivo: "no_guardada" });

    expect(cookiesEscritas).not.toHaveBeenCalled();
    expect(reportado()).toEqual(["weak_password"]);
    expect(trackBusinessMetric).not.toHaveBeenCalled();
  });

  it("si se guarda pero no se puede iniciar la sesión, la cuenta queda completa y se manda a entrar", async () => {
    authAcepta();
    auth("get", "user", 500, "unexpected_failure");

    expect(await completar()).toEqual({ ok: true, destino: "/entrar" });

    expect(reportado()).toHaveLength(1);
    expect(trackBusinessMetric).toHaveBeenCalledWith("auth.cuenta_completada");
  });
});

describe("mirarEnlace (plan 003, P4)", () => {
  it.each(["registro", "recuperacion", null] as const)("con un enlace de tipo %s lo dice, sin gastarlo", async (tipo) => {
    tipoDeEnlace(tipo);

    expect(await mirarEnlace(CODIGO)).toMatchObject({ tipo, error: null });
    expect(peticiones).toEqual(["POST /rest/v1/rpc/tipo_de_enlace"]);
  });
});
