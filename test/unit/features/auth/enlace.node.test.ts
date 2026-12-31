import { http, HttpResponse } from "msw";
import { headers } from "next/headers";
import { after } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Email } from "@/features/auth/domain/email";
import { pedirEnlace } from "@/features/auth/enlace";
import { BusinessError } from "@/shared/observability/errors";
import { flushReports, reportError } from "@/shared/observability/report";
import { trackBusinessMetric } from "@/shared/observability/track";
import { server } from "../../../msw/server";
import { AUTH, SUPABASE } from "../../../utils/auth";

vi.mock("next/headers", () => ({ headers: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn(), flushReports: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trackBusinessMetric: vi.fn() }));

const EVA = "eva@example.com" as Email;
const APP = "http://app.test";

let envios: { url: URL; cuerpo: Record<string, unknown> }[];
let tareas: (() => Promise<void>)[];

/** Ejecuta lo que se dejó para después de responder. */
const despuesDeResponder = () => Promise.all(tareas.map((tarea) => tarea()));

beforeEach(() => {
  envios = [];
  tareas = [];
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", SUPABASE);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "clave-publica-ficticia");
  vi.stubEnv("SUPABASE_SECRET_KEY", "clave-secreta-ficticia");
  vi.mocked(headers).mockResolvedValue(new Headers({ origin: APP }) as Awaited<ReturnType<typeof headers>>);
  vi.mocked(after).mockImplementation((tarea) => void tareas.push(tarea as () => Promise<void>));
  server.use(
    http.get(`${AUTH}/health`, () => HttpResponse.json({})),
    http.post(`${SUPABASE}/rest/v1/rpc/estado_para_enlace`, () => HttpResponse.json("nueva")),
    http.post(`${AUTH}/otp`, async ({ request }) => {
      envios.push({ url: new URL(request.url), cuerpo: (await request.json()) as Record<string, unknown> });
      return HttpResponse.json({});
    }),
  );
});
afterEach(() => vi.unstubAllEnvs());

describe("pedirEnlace", () => {
  it("responde antes de enviar, y el envío va sin PKCE a elegir-contrasena", async () => {
    expect(await pedirEnlace(EVA, "registro")).toEqual({ ok: true });
    expect(envios).toEqual([]);

    await despuesDeResponder();

    expect(envios).toHaveLength(1);
    expect(envios[0]!.cuerpo).toMatchObject({ email: EVA, code_challenge: null });
    expect(envios[0]!.url.searchParams.get("redirect_to")).toBe(`${APP}/elegir-contrasena`);
  });
});

/** Lo que contesta `estado_para_enlace`. */
const conEstado = (estado: string) =>
  server.use(http.post(`${SUPABASE}/rest/v1/rpc/estado_para_enlace`, () => HttpResponse.json(estado)));

describe("pedirEnlace al registrarse, según el estado del email", () => {
  it.each([
    ["nueva", 1],
    ["pendiente", 1],
    ["reciente", 0],
    ["completa", 0],
  ])("%s: la misma respuesta y %d envíos", async (estado, cuantos) => {
    conEstado(estado);

    expect(await pedirEnlace(EVA, "registro")).toEqual({ ok: true });
    await despuesDeResponder();

    expect(envios).toHaveLength(cuantos);
  });
});

describe("pedirEnlace desde «pedir otro enlace»", () => {
  it.each([
    ["nueva", 0],
    ["pendiente", 1],
    ["reciente", 0],
    ["completa", 0],
  ])("%s: la misma respuesta y %d envíos, sin crear cuentas", async (estado, cuantos) => {
    conEstado(estado);

    expect(await pedirEnlace(EVA, "reenvio")).toEqual({ ok: true });
    await despuesDeResponder();

    expect(envios).toHaveLength(cuantos);
  });
});

describe("la métrica de enlaces enviados", () => {
  it.each(["nueva", "pendiente"])("cuenta el envío a una cuenta %s, sin el email", async (estado) => {
    conEstado(estado);

    await pedirEnlace(EVA, "registro");
    await despuesDeResponder();

    expect(vi.mocked(trackBusinessMetric).mock.calls).toEqual([["auth.enlace_enviado", 1, { cuenta: estado }]]);
  });
});

/** Auth rechaza el envío como lo hace de verdad: el mensaje puede llevar el email. */
const sinPoderEnviar = (status: number, error_code: string) =>
  server.use(
    http.post(`${AUTH}/otp`, () =>
      HttpResponse.json({ code: status, error_code, msg: `no se pudo enviar a ${EVA}` }, { status }),
    ),
  );

const reportado = () => {
  const [error, contexto] = vi.mocked(reportError).mock.calls[0]!;
  return { error: error as BusinessError, contexto };
};

describe("cuando el correo no se puede enviar (RF-47)", () => {
  it.each([
    // Con un 500, supabase-js no conserva el código: queda el nombre del error y el estado
    ["el servidor de correo falla", 500, "unexpected_failure", "AuthRetryableFetchError HTTP 500"],
    ["el cupo de envíos está agotado", 429, "over_email_send_rate_limit", "over_email_send_rate_limit"],
  ])("%s: la misma respuesta, y se reporta sin el email", async (_caso, status, codigo, motivo) => {
    sinPoderEnviar(status, codigo);

    expect(await pedirEnlace(EVA, "registro")).toEqual({ ok: true });
    await despuesDeResponder();

    expect(reportError).toHaveBeenCalledOnce();
    const { error, contexto } = reportado();
    expect(error).toBeInstanceOf(BusinessError);
    expect({ code: error.code, message: error.message }).toEqual({ code: "auth.envio_de_enlace", message: motivo });
    expect(contexto).toEqual({ feature: "auth" });
    expect(flushReports).toHaveBeenCalledOnce();
    expect(trackBusinessMetric).not.toHaveBeenCalled();
  });
});

describe("cuando Auth dice que no por el minuto entre envíos", () => {
  it("«hace menos de 1 minuto» no se reporta", async () => {
    const estados = ["pendiente", "reciente"];
    server.use(http.post(`${SUPABASE}/rest/v1/rpc/estado_para_enlace`, () => HttpResponse.json(estados.shift())));
    sinPoderEnviar(429, "over_email_send_rate_limit");

    await pedirEnlace(EVA, "registro");
    await despuesDeResponder();

    expect(reportError).not.toHaveBeenCalled();
  });
});

describe("cuando no se puede saber el estado del email", () => {
  it("no envía nada y lo reporta con el código de la base de datos", async () => {
    server.use(
      http.post(`${SUPABASE}/rest/v1/rpc/estado_para_enlace`, () =>
        HttpResponse.json({ code: "PGRST301", message: "fallo" }, { status: 503 }),
      ),
    );

    expect(await pedirEnlace(EVA, "registro")).toEqual({ ok: true });
    await despuesDeResponder();

    expect(envios).toEqual([]);
    expect(reportado().error.message).toBe("PGRST301");
  });
});

describe("cuando Auth no responde antes de contestar (plan P3)", () => {
  it.each([
    ["devuelve un error", () => HttpResponse.json({}, { status: 503 })],
    ["no hay conexión", () => HttpResponse.error()],
  ])("%s: lo dice, lo reporta y no deja nada para después", async (_caso, respuesta) => {
    server.use(http.get(`${AUTH}/health`, respuesta));

    expect(await pedirEnlace(EVA, "registro")).toEqual({ ok: false, motivo: "sin_conexion" });

    expect(tareas).toEqual([]);
    expect(reportError).toHaveBeenCalledWith(expect.any(Error), { feature: "auth" });
  });
});

describe("pedirEnlace con una clave que Supabase rechaza", () => {
  it("lo reporta con el estado HTTP, no con un motivo vacío", async () => {
    server.use(
      http.post(`${SUPABASE}/rest/v1/rpc/estado_para_enlace`, () =>
        HttpResponse.json({ message: "Invalid API key" }, { status: 401 }),
      ),
    );

    await pedirEnlace(EVA, "registro");
    await despuesDeResponder();

    expect(vi.mocked(reportError).mock.lastCall![0]).toMatchObject({ message: "HTTP 401" });
  });
});
