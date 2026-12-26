// Reintentos de red: solo métodos idempotentes y solo fallos transitorios (sin respuesta, 408, 429, 5xx).
const IDEMPOTENT = new Set(["GET", "HEAD", "OPTIONS", "PUT", "DELETE"]);
const REQUEST_TIMEOUT = 408;
const TOO_MANY_REQUESTS = 429;
const TRANSIENT_STATUS = new Set([REQUEST_TIMEOUT, TOO_MANY_REQUESTS]);
const SERVER_ERROR = 500;

type RetryInput = { method: string; status?: number; attempt: number; retries: number };

export function shouldRetry({ method, status, attempt, retries }: RetryInput): boolean {
  if (attempt >= retries || !IDEMPOTENT.has(method.toUpperCase())) return false;
  return status === undefined || TRANSIENT_STATUS.has(status) || status >= SERVER_ERROR;
}

/** Espera exponencial: base, 2·base, 4·base... */
export const backoffDelay = (attempt: number, baseMs: number): number => baseMs * 2 ** attempt;
