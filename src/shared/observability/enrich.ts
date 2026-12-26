import type { ErrorEvent, EventHint } from "@sentry/nextjs";
import { classifyError, factsOf } from "./errors";

/** beforeSend: etiqueta tipo y severidad (error.type, error.severity), agrupa (fingerprint) y baja a warning lo leve. */
export function enrichEvent(event: ErrorEvent, hint: EventHint, appOrigin?: string): ErrorEvent {
  const exception = event.exception?.values?.at(-1);
  const frames = exception?.stacktrace?.frames?.map((frame) => ({ filename: frame.filename, inApp: frame.in_app }));
  const { type, severity, fingerprint } = classifyError({ ...factsOf(hint.originalException), frames, appOrigin });
  return {
    ...event,
    tags: { ...event.tags, "error.type": type, "error.severity": severity },
    ...(fingerprint && { fingerprint }),
    ...(severity === "low" && { level: "warning" as const }),
  };
}
