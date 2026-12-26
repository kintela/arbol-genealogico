import type { ErrorEvent, EventHint } from "@sentry/nextjs";
import { enrichEvent } from "@/shared/observability/enrich";
import { currentPhase, samplingFor } from "@/shared/observability/sampling";

export const sampling = samplingFor(currentPhase());

// Opciones comunes de navegador, servidor y edge. environment = production | preview | development.
// Solo producción envía: así el panel y las alertas de Sentry son solo de lo que ven los usuarios.
export function baseOptions(environment: string | undefined) {
  return {
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    environment: environment ?? "development",
    enabled: environment === "production",
    tracesSampleRate: sampling.traces,
    enableLogs: true,
    sendDefaultPii: false, // nada de IP ni datos personales: el usuario se identifica solo por id (skill observability)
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
