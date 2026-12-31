import { http, HttpResponse } from "msw";
import { cookies } from "next/headers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Contrasena } from "@/features/auth/domain/contrasena";
import { elegirContrasenaAction } from "@/features/auth/actions";
import { mirarEnlace } from "@/features/auth/enlace";
import { cambiarContrasena } from "@/features/auth/recuperacion";
import { reportError } from "@/shared/observability/report";
import { trackBusinessMetric } from "@/shared/observability/track";
import { server } from "../../../msw/server";
import { AUTH, cookieDeAna, sesionDeAna, SUPABASE } from "../../../utils/auth";

vi.mock("next/headers", () => ({ headers: vi.fn(async () => new Headers()), cookies: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn(), flushReports: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trackBusinessMetric: vi.fn() }));

// Datos ficticios de los ejemplos de la spec.
const CODIGO = "codigo-ficticio";
const NUEVA = "encina-1901" as Contrasena;
const PRIVADO = `ana@example.com ${NUEVA} ${CODIGO}`;

let peticiones: string[];
let cookiesEscritas: ReturnType<typeof vi.fn>;

const anotar = ({ request }: { request: Request }) => void peticiones.push(`${request.method} ${new URL(request.url).pathname}`);

const tipoDeEnlace = (tipo: "registro" | "recuperacion" | null) =>
  server.use(http.post(`${SUPABASE}/rest/v1/rpc/tipo_de_enlace`, () => HttpResponse.json(tipo)));

beforeEach(() => {
  peticiones = [];
  cookiesEscritas = vi.fn();
  vi.mocked(cookies).mockResolvedValue({ getAll: () => [], set: cookiesEscritas } as unknown as Awaited<ReturnType<typeof cookies>>);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", SUPABASE);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "clave-publica-ficticia");
  vi.stubEnv("SUPABASE_SECRET_KEY", "clave-secreta-ficticia");
  tipoDeEnlace("recuperacion");
  // Auth acepta el código y la contraseña, y da la sesión de Ana.
  server.use(
    http.post(`${AUTH}/verify`, () => HttpResponse.json(sesionDeAna())),
    http.put(`${AUTH}/user`, () => HttpResponse.json(sesionDeAna().user)),
    http.get(`${AUTH}/user`, () => HttpResponse.json(sesionDeAna().user)),
    http.post(`${AUTH}/logout`, () => new HttpResponse(null, { status: 204 })),
  );
  server.events.on("request:start", anotar);
});
afterEach(() => {
  server.events.removeListener("request:start", anotar);
  vi.unstubAllEnvs();
});

const cambiar = async () => cambiarContrasena({ codigo: CODIGO, contrasena: NUEVA }, await mirarEnlace(CODIGO));

describe("cambiarContrasena (RF-9)", () => {
  it("mira, gasta el enlace, guarda la contraseña y solo al final inicia la sesión", async () => {
    expect(await cambiar()).toEqual({ ok: true, destino: "/arboles" });

    expect(peticiones).toEqual([
      "POST /rest/v1/rpc/tipo_de_enlace",
      "POST /auth/v1/verify",
      "PUT /auth/v1/user",
      "POST /auth/v1/logout",
      "GET /auth/v1/user",
    ]);
    expect(cookiesEscritas).toHaveBeenCalledWith(expect.stringContaining("auth-token"), expect.any(String), expect.anything());
    expect(reportError).not.toHaveBeenCalled();
  });
});

describe("las otras sesiones (RF-15)", () => {
  it.each([
    ["una contraseña distinta", 200, ""],
    ["la misma que tenía", 422, "same_password"],
  ])("con %s se cierran con el token de Ana, antes de escribir las cookies", async (_caso, status, codigo) => {
    if (codigo) auth("put", "user", status, codigo);
    const cierres: { alcance: string | null; token: string | null; cookiesAntes: number }[] = [];
    server.use(
      http.post(`${AUTH}/logout`, ({ request }) => {
        cierres.push({
          alcance: new URL(request.url).searchParams.get("scope"),
          token: request.headers.get("authorization"),
          cookiesAntes: cookiesEscritas.mock.calls.length,
        });
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await cambiar();

    expect(cierres).toEqual([{ alcance: "others", token: expect.stringMatching(/^Bearer ey/), cookiesAntes: 0 }]);
    expect(cookiesEscritas).toHaveBeenCalled();
  });
});

const auth = (metodo: "post" | "put", ruta: string, status: number, error_code: string) =>
  server.use(http[metodo](`${AUTH}/${ruta}`, () => HttpResponse.json({ code: status, error_code, msg: "fallo" }, { status })));

const NO_VALIDO = { ok: false, motivo: "no_valido", conSesion: false };
const MIRAR = "POST /rest/v1/rpc/tipo_de_enlace";

describe("si el enlace deja de servir entre abrirlo y guardar (RF-12)", () => {
  // La acción manda los de registro a `completarCuenta` con la misma consulta; si uno llegara aquí, no se gasta.
  it.each([null, "registro"] as const)("al mirarlo es de tipo %s: no lo gasta", async (tipo) => {
    tipoDeEnlace(tipo);

    expect(await cambiar()).toEqual(NO_VALIDO);

    expect(peticiones).toEqual([MIRAR]);
    expect(cookiesEscritas).not.toHaveBeenCalled();
    expect(reportError).not.toHaveBeenCalled();
  });

  it("Auth lo rechaza al gastarlo: lo mismo, sin cambiar la contraseña ni reportarlo", async () => {
    auth("post", "verify", 403, "otp_expired");

    expect(await cambiar()).toEqual(NO_VALIDO);

    expect(peticiones).toEqual([MIRAR, "POST /auth/v1/verify"]);
    expect(cookiesEscritas).not.toHaveBeenCalled();
    expect(reportError).not.toHaveBeenCalled();
  });
});

describe("si la contraseña es la que ya tenía (RF-11)", () => {
  it("sigue como si se hubiera guardado: inicia la sesión, sin error", async () => {
    auth("put", "user", 422, "same_password");

    expect(await cambiar()).toEqual({ ok: true, destino: "/arboles" });

    expect(cookiesEscritas).toHaveBeenCalled();
    expect(reportError).not.toHaveBeenCalled();
  });
});

const reportado = () => vi.mocked(reportError).mock.calls.map(([error]) => error);
/** Un fallo grave: solo la regla y el código, nunca el mensaje de Supabase. */
const grave = (codigo?: string) =>
  expect.objectContaining({ name: "BusinessError", code: "auth.elegir_contrasena", ...(codigo && { message: codigo }) });

describe("si falla el guardado, con el enlace ya gastado (paso 3)", () => {
  it.each([
    ["Auth falla", 500, "unexpected_failure", "no_guardada"],
    ["Auth no la admite", 422, "weak_password", "no_guardada"],
    ["hay demasiados intentos (RF-24, A1)", 429, "over_request_rate_limit", "no_guardada"],
    ["contesta un intermediario", 502, "bad_gateway", "sin_confirmar"],
  ])("%s: %s %s da «%s», sin tocar las cookies, y lo reporta", async (_caso, status, codigo, motivo) => {
    auth("put", "user", status, codigo);

    expect(await cambiar()).toEqual({ ok: false, motivo });

    expect(cookiesEscritas).not.toHaveBeenCalled();
    expect(reportado()).toEqual([grave()]);
  });

  it("si no llega respuesta, no afirma que haya cambiado ni que no (RF-23)", async () => {
    server.use(http.put(`${AUTH}/user`, () => HttpResponse.error()));

    expect(await cambiar()).toEqual({ ok: false, motivo: "sin_confirmar" });

    expect(cookiesEscritas).not.toHaveBeenCalled();
    expect(reportado()).toEqual([grave("AuthRetryableFetchError")]);
  });
});

/** Demasiados intentos es un freno de terceros: severidad baja. */
const freno = expect.objectContaining({ name: "HttpError", status: 429 });

describe("si falla al gastar el enlace, que así no se gasta (paso 2)", () => {
  it.each([
    ["hay demasiados intentos (RF-24)", 429, "over_request_rate_limit", "limite", freno],
    ["Auth falla (RF-14)", 500, "unexpected_failure", "fallo", grave()],
    ["contesta un intermediario (RF-23)", 502, "bad_gateway", "sin_confirmar", grave()],
  ])("%s: %s %s da «%s», sin cambiar nada, y lo reporta", async (_caso, status, codigo, motivo, error) => {
    auth("post", "verify", status, codigo);

    expect(await cambiar()).toEqual({ ok: false, motivo });

    expect(peticiones).toEqual([MIRAR, "POST /auth/v1/verify"]);
    expect(cookiesEscritas).not.toHaveBeenCalled();
    expect(reportado()).toEqual([error]);
  });
});

describe("si no se puede saber de qué tipo es el enlace (paso 1)", () => {
  it.each([
    ["hay demasiados intentos (RF-24)", 429, "limite", freno],
    ["la base de datos falla (RF-14)", 500, "fallo", grave("PGRST301")],
    ["contesta un intermediario (RF-23)", 503, "sin_confirmar", grave("PGRST301")],
  ])("%s: %s da «%s», sin gastarlo ni decir que no sirva", async (_caso, status, motivo, error) => {
    server.use(http.post(`${SUPABASE}/rest/v1/rpc/tipo_de_enlace`, () => HttpResponse.json({ code: "PGRST301", message: "fallo" }, { status })));

    expect(await cambiar()).toEqual({ ok: false, motivo });

    expect(peticiones).toEqual([MIRAR]);
    expect(cookiesEscritas).not.toHaveBeenCalled();
    expect(reportado()).toEqual([error]);
  });
});

describe("si solo falla la primera consulta del tipo al guardar (RF-24, P11)", () => {
  it.each([
    ["demasiados intentos", 429, "limite", freno],
    ["un fallo de la base de datos", 500, "fallo", grave("PGRST301")],
    ["un corte puntual", 503, "sin_confirmar", grave("PGRST301")],
  ])("de un enlace de registro, con %s: no dice que no sirva, no lo gasta y lo reporta", async (_caso, status, motivo, error) => {
    let consultas = 0;
    server.use(
      http.post(`${SUPABASE}/rest/v1/rpc/tipo_de_enlace`, () =>
        consultas++ === 0 ? HttpResponse.json({ code: "PGRST301", message: "fallo" }, { status }) : HttpResponse.json("registro"),
      ),
    );
    const datos = new FormData();
    datos.set("contrasena", NUEVA);
    datos.set("repeticion", NUEVA);

    expect(await elegirContrasenaAction(CODIGO, datos)).toEqual({ ok: false, motivo });

    expect(peticiones).toEqual([MIRAR]);
    expect(reportado()).toEqual([error]);
  });
});

describe("lo que se reporta de un fallo", () => {
  it.each([
    ["mirar el enlace", () => http.post(`${SUPABASE}/rest/v1/rpc/tipo_de_enlace`, () => HttpResponse.json({ message: PRIVADO }, { status: 500 }))],
    ["gastarlo", () => http.post(`${AUTH}/verify`, () => HttpResponse.json({ msg: PRIVADO }, { status: 500 }))],
    ["guardar", () => http.put(`${AUTH}/user`, () => HttpResponse.json({ msg: PRIVADO }, { status: 422 }))],
  ])("al %s no lleva el email, la contraseña ni el código, aunque el mensaje de Supabase los traiga", async (_caso, fallo) => {
    server.use(fallo());

    await cambiar();

    const [error] = reportado() as Error[];
    expect(`${error!.message} ${JSON.stringify(error)}`).not.toMatch(/ana@example\.com|encina-1901|codigo-ficticio/);
  });
});

describe("si no se pueden cerrar las otras sesiones (RF-26)", () => {
  it.each([
    ["Auth lo rechaza", () => auth("post", "logout", 403, "bad_jwt"), "bad_jwt"],
    ["no llega respuesta", () => server.use(http.post(`${AUTH}/logout`, () => HttpResponse.error())), "AuthRetryableFetchError"],
  ])("%s: mantiene el cambio, entra con el aviso y lo reporta", async (_caso, fallo, codigo) => {
    fallo();

    expect(await cambiar()).toEqual({ ok: true, destino: "/arboles?aviso=sesiones" });

    expect(cookiesEscritas).toHaveBeenCalled();
    expect(reportado()).toEqual([
      expect.objectContaining({ name: "BusinessError", code: "auth.cerrar_otras_sesiones", message: codigo }),
    ]);
  });
});

/** Auth guarda la contraseña, pero no da por buena la sesión al iniciarla. */
const noIniciaLaSesion = (status = 403, error_code = "session_not_found") =>
  server.use(http.get(`${AUTH}/user`, () => HttpResponse.json({ code: status, error_code, msg: "fallo" }, { status })));

describe("si la contraseña se guarda y la sesión no se inicia (RF-25)", () => {
  it("lo dice, sin mandar a otra pantalla, y lo reporta", async () => {
    noIniciaLaSesion();

    expect(await cambiar()).toEqual({ ok: false, motivo: "sin_sesion", conSesion: false, sinCerrar: false });

    expect(cookiesEscritas).not.toHaveBeenCalled();
    expect(reportado()).toEqual([grave("AuthSessionMissingError HTTP 400")]);
  });

  const LUIS = "00000000-0000-4000-8000-000000000002";

  /** En el navegador hay guardada una sesión, y Auth dice de quién es. */
  function conSesionGuardada(deQuien: () => Response) {
    vi.mocked(cookies).mockResolvedValue({
      getAll: () => [cookieDeAna()],
      set: cookiesEscritas,
    } as unknown as Awaited<ReturnType<typeof cookies>>);
    let preguntas = 0;
    // La primera pregunta es por la sesión nueva, que falla; las siguientes, por la guardada.
    server.use(
      http.get(`${AUTH}/user`, () =>
        preguntas++ === 0
          ? HttpResponse.json({ code: 403, error_code: "session_not_found", msg: "fallo" }, { status: 403 })
          : deQuien(),
      ),
    );
  }

  it.each([
    ["de otra cuenta", () => HttpResponse.json({ id: LUIS }), true],
    ["que no se puede comprobar", () => HttpResponse.error(), true],
    ["de la misma cuenta", () => HttpResponse.json(sesionDeAna().user), false],
  ])("con una sesión %s en el navegador: no la toca y avisa si hay que cerrarla", async (_caso, deQuien, conSesion) => {
    conSesionGuardada(deQuien);

    expect(await cambiar()).toMatchObject({ motivo: "sin_sesion", conSesion });

    expect(cookiesEscritas).not.toHaveBeenCalled();
  });
});

describe("si fallan el cierre y el inicio de sesión (RF-25, RF-26)", () => {
  it("cuenta las dos cosas y reporta las dos", async () => {
    auth("post", "logout", 403, "bad_jwt");
    noIniciaLaSesion();

    expect(await cambiar()).toEqual({ ok: false, motivo: "sin_sesion", conSesion: false, sinCerrar: true });

    expect(reportado()).toEqual([
      expect.objectContaining({ code: "auth.cerrar_otras_sesiones" }),
      expect.objectContaining({ code: "auth.elegir_contrasena" }),
    ]);
  });
});

describe("cuántas acaban en una contraseña nueva", () => {
  const bien = () => {};

  it.each([
    ["todo va bien", bien, "cerradas"],
    ["no se cierran las otras", () => auth("post", "logout", 403, "bad_jwt"), "sin_cerrar"],
    ["la sesión no se inicia", () => noIniciaLaSesion(), "cerradas"],
  ])("si %s, cuenta una, con las sesiones %s", async (_caso, preparar, sesiones) => {
    preparar();

    await cambiar();

    expect(vi.mocked(trackBusinessMetric).mock.calls).toEqual([["auth.contrasena_recuperada", 1, { sesiones }]]);
  });

  it("si no se guarda, no cuenta ninguna", async () => {
    auth("put", "user", 500, "unexpected_failure");

    await cambiar();

    expect(trackBusinessMetric).not.toHaveBeenCalled();
  });
});
