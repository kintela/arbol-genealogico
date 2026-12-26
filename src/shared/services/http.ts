import { backoffDelay, shouldRetry } from "@/shared/utils/retry";

// fetch con timeout y reintentos para los errores de red (skill observability): el usuario ve
// «reintentando» en vez de un fallo, y lo que no se recupera llega clasificado como "network".

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

type FetchJsonOptions = RequestInit & { retries?: number; retryDelayMs?: number; timeoutMs?: number };
type Attempt = { ok: true; data: unknown } | { ok: false; status?: number; error: Error };

const DEFAULT_RETRIES = 2;
const DEFAULT_RETRY_DELAY_MS = 300;
const DEFAULT_TIMEOUT_MS = 10_000;
const NO_CONTENT = 204;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function attemptFetch(url: string, init: RequestInit, timeoutMs: number): Promise<Attempt> {
  try {
    const response = await fetch(url, { ...init, signal: init.signal ?? AbortSignal.timeout(timeoutMs) });
    if (!response.ok) return { ok: false, status: response.status, error: new HttpError(response.status, `${url} respondió ${response.status}`) };
    return { ok: true, data: response.status === NO_CONTENT ? undefined : await response.json() };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error : new Error(String(error)) };
  }
}

export async function fetchJson<T>(url: string, options: FetchJsonOptions = {}): Promise<T> {
  const { retries = DEFAULT_RETRIES, retryDelayMs = DEFAULT_RETRY_DELAY_MS, timeoutMs = DEFAULT_TIMEOUT_MS, ...init } = options;
  const method = init.method ?? "GET";
  for (let attempt = 0; ; attempt += 1) {
    const result = await attemptFetch(url, init, timeoutMs);
    if (result.ok) return result.data as T;
    if (!shouldRetry({ method, status: result.status, attempt, retries })) throw result.error;
    await sleep(backoffDelay(attempt, retryDelayMs));
  }
}
