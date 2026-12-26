import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "edge") await import("./lib/sentry/edge");
  else await import("./lib/sentry/server");
}

// Errores de las peticiones al servidor (Server Components, Route Handlers, middleware)
export const onRequestError = Sentry.captureRequestError;
