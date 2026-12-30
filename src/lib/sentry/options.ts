import type { BrowserOptions, ErrorEvent, EventHint } from "@sentry/nextjs";
import { enrichEvent } from "@/shared/observability/enrich";
import { currentPhase, samplingFor } from "@/shared/observability/sampling";

export const sampling = samplingFor(currentPhase());

// Únicas cabeceras cuyo valor viaja (el resto sale como "[Filtered]"). Lista de permitidas y no de vetadas: la IP y la
// ubicación llegan en muchas (x-forwarded-for, x-vercel-ip-*) y el código de un enlace, en referer y en las de Next.
// El SDK compara por fragmento: "accept" incluye accept-language y "host", x-forwarded-host.
const CABECERAS = ["user-agent", "sec-ch-ua", "accept", "content-type", "content-length", "host", "x-vercel-id"];

// urlQueryParams no alcanza a las direcciones que anota el propio Next en sus trazas
const DIRECCIONES = ["http.target", "http.url", "next.span_name", "sentry.segment.name"];
const sinParametros = (texto: string) => texto.replace(/[?#]\S*/, "");
type Traza = Parameters<NonNullable<BrowserOptions["beforeSendSpan"]>>[0];

// Opciones comunes de navegador, servidor y edge. environment = production | preview | development.
// Solo producción envía: así el panel y las alertas de Sentry son solo de lo que ven los usuarios.
export function baseOptions(environment: string | undefined) {
  return {
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    environment: environment ?? "development",
    enabled: environment === "production",
    tracesSampleRate: sampling.traces,
    enableLogs: true,
    // Sin datos personales (skill observability). El usuario se identifica solo por id.
    dataCollection: {
      userInfo: false, cookies: false, httpBodies: [], stackFrameVariables: false, urlQueryParams: false,
      httpHeaders: { allow: CABECERAS },
    },
    beforeSendSpan: (span: Traza) => ({
      ...span,
      name: sinParametros(span.name),
      attributes: Object.fromEntries(
        Object.entries(span.attributes ?? {}).map(([clave, valor]) => [
          clave,
          DIRECCIONES.includes(clave) && typeof valor === "string" ? sinParametros(valor) : valor,
        ]),
      ),
    }),
    // Clasifica (error.type, error.severity) y agrupa cada error antes de enviarlo (skill observability)
    beforeSend: (event: ErrorEvent, hint: EventHint) =>
      enrichEvent(event, hint, typeof window === "undefined" ? undefined : window.location.origin),
  };
}

// Formulario «Contar qué pasó» (feedback del usuario con captura): se abre desde la UI de error, sin botón flotante
export const feedbackOptions = {
  autoInject: false,
  colorScheme: "system",
  showName: false,
  showEmail: false,
  formTitle: "Contar qué pasó",
  messageLabel: "¿Qué intentabas hacer?",
  messagePlaceholder: "Por ejemplo: no me dejaba pagar",
  submitButtonLabel: "Enviar",
  cancelButtonLabel: "Cancelar",
  addScreenshotButtonLabel: "Añadir captura de pantalla",
  removeScreenshotButtonLabel: "Quitar captura",
  successMessageText: "Gracias, nos ayuda a arreglarlo.",
  isRequiredLabel: "(obligatorio)",
} as const;
