import * as Sentry from "@sentry/nextjs";
import { baseOptions } from "./options";

// Servidor (Node): errores de Server Components, Server Actions y Route Handlers.
// serveTunnelIntegration responde al túnel del navegador (tunnel: true): los bloqueadores no se comen los eventos.
Sentry.init({ ...baseOptions(process.env.VERCEL_ENV), integrations: [Sentry.serveTunnelIntegration()] });
