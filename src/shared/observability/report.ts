import * as Sentry from "@sentry/nextjs";

type ReportContext = { feature?: string; componentStack?: string };

/** Reporta un error inesperado capturado a mano (boundary, try/catch) y devuelve su id para ligar el feedback. */
export function reportError(error: unknown, { feature, componentStack }: ReportContext = {}): string | undefined {
  return Sentry.captureException(error, {
    tags: feature ? { feature } : undefined,
    contexts: componentStack ? { react: { componentStack } } : undefined,
  });
}

const ESPERA_DE_ENVIO_MS = 2_000;

/** En `after()`, el servidor puede congelarse al terminar la tarea: se espera a que salgan los eventos. */
export const flushReports = (): PromiseLike<boolean> => Sentry.flush(ESPERA_DE_ENVIO_MS);

/** Solo hay feedback donde Sentry está activo (production). */
export const canAskFeedback = (): boolean => Sentry.getFeedback() !== undefined;

/** Formulario «Contar qué pasó» (con captura de pantalla), ligado al error y a su Session Replay. */
export async function askFeedback(eventId?: string): Promise<void> {
  const errorId = eventId ?? Sentry.lastEventId();
  const form = await Sentry.getFeedback()?.createForm({ tags: errorId ? { error_event_id: errorId } : {} });
  form?.appendToDom();
  form?.open();
}
