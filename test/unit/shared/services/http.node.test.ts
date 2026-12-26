import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { fetchJson, HttpError } from "@/shared/services/http";
import { server } from "../../../msw/server";

const URL = "https://api.example.com/items";

describe("fetchJson", () => {
  it("devuelve el JSON de una respuesta correcta", async () => {
    server.use(http.get(URL, () => HttpResponse.json([{ id: 1 }])));
    await expect(fetchJson(URL)).resolves.toEqual([{ id: 1 }]);
  });

  it("una respuesta sin contenido devuelve undefined", async () => {
    server.use(http.delete(URL, () => new HttpResponse(null, { status: 204 })));
    await expect(fetchJson(URL, { method: "DELETE" })).resolves.toBeUndefined();
  });

  it("reintenta un fallo transitorio y se recupera", async () => {
    server.use(
      http.get(URL, () => new HttpResponse(null, { status: 503 }), { once: true }),
      http.get(URL, () => HttpResponse.json({ ok: true })),
    );
    await expect(fetchJson(URL, { retryDelayMs: 0 })).resolves.toEqual({ ok: true });
  });

  it("tras agotar los reintentos lanza un HttpError con el estado", async () => {
    server.use(http.get(URL, () => new HttpResponse(null, { status: 503 })));
    const error = await fetchJson(URL, { retries: 1, retryDelayMs: 0 }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(HttpError);
    expect(error).toMatchObject({ name: "HttpError", status: 503 });
  });

  it("un error del cliente no se reintenta", async () => {
    let calls = 0;
    server.use(http.post(URL, () => { calls += 1; return new HttpResponse(null, { status: 422 }); }));
    await expect(fetchJson(URL, { method: "POST" })).rejects.toMatchObject({ status: 422 });
    expect(calls).toBe(1);
  });

  it("un fallo de red sin respuesta llega como error de red", async () => {
    server.use(http.get(URL, () => HttpResponse.error()));
    await expect(fetchJson(URL, { retries: 0 })).rejects.toThrow(TypeError);
  });

  it("corta la petición al pasar el tiempo máximo", async () => {
    server.use(http.get(URL, () => new Promise(() => {})));
    await expect(fetchJson(URL, { retries: 0, timeoutMs: 10 })).rejects.toMatchObject({ name: "TimeoutError" });
  });

  it("convierte en Error lo que no lo es", async () => {
    const error = await fetchJson(URL, { retries: 0, signal: AbortSignal.abort("cancelado") }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(Error);
  });
});
