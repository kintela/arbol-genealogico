import { http, HttpResponse } from "msw";
import { cookies } from "next/headers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createClient } from "@/lib/supabase/server";
import { server } from "../../../msw/server";
import { almacenDeCookies, AUTH, cookieDeAna, SUPABASE } from "../../../utils/auth";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));

const set = vi.fn();

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", SUPABASE);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "clave-publica-ficticia");
  vi.mocked(cookies).mockResolvedValue({ ...almacenDeCookies([cookieDeAna()]), set } as never);
  server.use(
    http.get(`${AUTH}/user`, () =>
      HttpResponse.json({ code: "session_not_found", message: "x" }, { status: 403, headers: { "X-Supabase-Api-Version": "2024-01-01" } }),
    ),
  );
});
afterEach(() => vi.unstubAllEnvs());

describe("createClient con una sesión que Auth ha anulado (RF-48)", () => {
  it("por defecto borra la cookie", async () => {
    await (await createClient()).auth.getUser();

    expect(set).toHaveBeenCalledWith("sb-supabase-auth-token", "", expect.anything());
  });

  it("si se pide conservarla, no la toca", async () => {
    await (await createClient({ conservarSesion: true })).auth.getUser();

    expect(set).not.toHaveBeenCalled();
  });
});
