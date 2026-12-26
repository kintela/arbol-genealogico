// Clasificación de errores (skill observability, «Errores y Release Health»): tipo, severidad y huella
// (fingerprint) para que N errores iguales sean 1 alerta. La usan el envío a Sentry y la UI de error.

type ErrorType = "network" | "business" | "chunk" | "third-party" | "unknown";
type Severity = "high" | "medium" | "low";
type Frame = { filename?: string; inApp?: boolean };
type ErrorFacts = { name?: string; message?: string; code?: string; frames?: Frame[]; appOrigin?: string };
type Classification = { type: ErrorType; severity: Severity; fingerprint?: string[] };

/** Fallo de lógica de negocio (dinero, reglas, invariantes): severidad alta y una alerta por código. */
export class BusinessError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "BusinessError";
    this.code = code;
  }
}

const CHUNK = /ChunkLoadError|Loading (CSS )?chunk \S+ failed|dynamically imported module|Importing a module script failed/i;
const NETWORK = /Failed to fetch|NetworkError|Load failed|Network request failed/i;
const NETWORK_NAMES = new Set(["AbortError", "TimeoutError", "HttpError"]);
const ABSOLUTE_URL = /^https?:\/\//;

function isForeign({ filename = "", inApp }: Frame, appOrigin?: string): boolean {
  if (inApp === false || filename.includes("node_modules")) return true;
  return appOrigin !== undefined && ABSOLUTE_URL.test(filename) && !filename.startsWith(appOrigin);
}

const isThirdParty = ({ frames = [], appOrigin }: ErrorFacts): boolean =>
  frames.length > 0 && frames.every((frame) => isForeign(frame, appOrigin));

export function classifyError(facts: ErrorFacts): Classification {
  const name = facts.name ?? "Error";
  const text = `${name} ${facts.message ?? ""}`;
  if (name === "BusinessError") return { type: "business", severity: "high", fingerprint: ["business", facts.code ?? "sin-codigo"] };
  if (CHUNK.test(text)) return { type: "chunk", severity: "medium", fingerprint: ["chunk-load"] };
  if (NETWORK_NAMES.has(name) || NETWORK.test(text)) return { type: "network", severity: "low", fingerprint: ["network", name] };
  if (isThirdParty(facts)) return { type: "third-party", severity: "medium", fingerprint: ["third-party", name, facts.message ?? ""] };
  return { type: "unknown", severity: "medium" };
}

export function factsOf(error: unknown): ErrorFacts {
  if (error instanceof BusinessError) return { name: error.name, message: error.message, code: error.code };
  if (error instanceof Error) return { name: error.name, message: error.message };
  return { message: String(error) };
}
