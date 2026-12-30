import { http, HttpResponse } from "msw";
import { cookies, headers } from "next/headers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { server } from "../../../msw/server";
import { almacenDeCookies, AUTH, SUPABASE } from "../../../utils/auth";

vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));

let enviadas: Headers | undefined;

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", SUPABASE);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "clave-publica-ficticia");
  vi.stubEnv("SUPABASE_SECRET_KEY", "clave-secreta-ficticia");
  server.use(
    http.post(`${AUTH}/otp`, ({ request }) => {
      enviadas = request.headers;
      return HttpResponse.json({});
    }),
  );
});
afterEach(() => vi.unstubAllEnvs());

const visitante = (cabeceras: Record<string, string>) =>
  vi.mocked(headers).mockResolvedValue(new Headers(cabeceras) as Awaited<ReturnType<typeof headers>>);
const llamar = async () => (await createAdminClient()).auth.signInWithOtp({ email: "ana@example.com" });

describe("createAdminClient: la IP del visitante (plan 1.3)", () => {
  it("va en Sb-Forwarded-For junto con la clave secreta", async () => {
    visitante({ "x-forwarded-for": "203.0.113.7" });

    await llamar();

    expect(enviadas?.get("apikey")).toBe("clave-secreta-ficticia");
    expect(enviadas?.get("sb-forwarded-for")).toBe("203.0.113.7");
  });
});

describe("createAdminClient sin una sola IP", () => {
  it("de una cadena de proxies toma la primera, la del visitante", async () => {
    visitante({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" });

    await llamar();

    expect(enviadas?.get("sb-forwarded-for")).toBe("203.0.113.7");
  });

  it("sin IP no envía la cabecera", async () => {
    visitante({});

    await llamar();

    expect(enviadas?.has("sb-forwarded-for")).toBe(false);
  });
});

describe("el cliente de la sesión del usuario", () => {
  it("no envía nunca la IP ni la clave secreta", async () => {
    visitante({ "x-forwarded-for": "203.0.113.7" });
    vi.mocked(cookies).mockResolvedValue(almacenDeCookies([]));

    await (await createClient()).auth.signInWithOtp({ email: "ana@example.com" });

    expect(enviadas?.get("apikey")).toBe("clave-publica-ficticia");
    expect(enviadas?.has("sb-forwarded-for")).toBe(false);
  });
});
