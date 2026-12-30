import * as Sentry from "@sentry/nextjs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { baseOptions } from "@/lib/sentry/options";

// El SDK real con un transporte en memoria: se comprueba lo que saldría hacia Sentry
const enviado: string[] = [];

beforeAll(() => {
  Sentry.init({
    ...baseOptions("production"),
    dsn: "https://clave@sentry.invalid/1",
    tracesSampleRate: 1,
    attachStacktrace: false, // sin el código fuente de este test, que contiene los datos buscados
    transport: () => ({
      send: async (sobre: unknown) => {
        enviado.push(JSON.stringify(sobre));
        return {};
      },
      flush: async () => true,
    }),
  });
});
beforeEach(() => {
  enviado.length = 0;
});
afterAll(() => Sentry.close());

const peticion = {
  method: "GET",
  url: "https://app.invalid/entrar?code=codigo-del-correo",
  query_string: "code=codigo-del-correo",
  cookies: { "sb-proyecto-auth-token": "galleta" },
  headers: {
    "user-agent": "navegador-de-prueba",
    "x-vercel-id": "cdg1::abc",
    cookie: "tema=galleta",
    "x-forwarded-for": "203.0.113.7",
    "x-real-ip": "203.0.113.7",
    "x-vercel-forwarded-for": "203.0.113.7",
    "x-vercel-proxied-for": "203.0.113.7",
    forwarded: "for=203.0.113.7",
    "x-vercel-ip-city": "Bilbao",
    "x-vercel-ip-latitude": "43.263012",
    referer: "https://app.invalid/entrar?code=codigo-del-correo",
    "next-router-state-tree": "codigo-del-correo",
    "x-vercel-sc-headers": "credencial",
  },
};
const PRIVADO = ["203.0.113.7", "codigo-del-correo", "galleta", "Bilbao", "43.263012", "credencial"];

async function capturar(captura: () => void) {
  Sentry.withIsolationScope((scope) => {
    scope.setSDKProcessingMetadata({ normalizedRequest: peticion });
    captura();
  });
  await Sentry.flush(2000);
  return enviado.join("\n");
}

describe("datos que salen hacia Sentry", () => {
  it("el SDK no recoge usuario, cookies, cuerpos, variables locales ni parámetros", () => {
    expect(Sentry.getClient()?.getDataCollectionOptions()).toMatchObject({
      userInfo: false,
      cookies: false,
      httpBodies: [],
      stackFrameVariables: false,
      urlQueryParams: false,
    });
  });

  it("un error lleva lo que sirve para depurar, sin IP, ubicación, cookies ni códigos", async () => {
    const salida = await capturar(() => Sentry.captureMessage("fallo"));

    expect(salida).toContain("navegador-de-prueba");
    expect(salida).toContain("cdg1::abc");
    for (const dato of PRIVADO) expect(salida).not.toContain(dato);
  });

  it("las trazas de Next no llevan los parámetros ni el fragmento de las direcciones", async () => {
    const salida = await capturar(() =>
      Sentry.startSpan(
        { name: "GET /entrar", attributes: { "http.target": "/entrar?code=codigo-del-correo" } },
        () =>
          Sentry.startSpan(
            {
              name: "fetch GET https://api.invalid/usuarios?email=codigo-del-correo",
              attributes: {
                "http.url": "https://app.invalid/entrar#codigo-del-correo",
                "next.span_name": "fetch GET https://api.invalid/usuarios?email=codigo-del-correo",
              },
            },
            () => undefined,
          ),
      ),
    );

    expect(salida).toContain("fetch GET https://api.invalid/usuarios");
    expect(salida).toContain('"/entrar"');
    expect(salida).not.toContain("codigo-del-correo");
  });
});
