import * as Sentry from "@sentry/nextjs";
import { baseOptions, feedbackOptions, sampling } from "@/lib/sentry/options";
import { sessionContext } from "@/shared/observability/context";
import { apartarCodigo } from "@/shared/utils/codigo-del-enlace";

function iniciarSentry() {
  // Navegador: errores, trazas de navegación, Session Replay (recorridos de usuario; textos e inputs enmascarados),
  // sesiones para Release Health (automáticas) y feedback del usuario.
  Sentry.init({
    ...baseOptions(process.env.NEXT_PUBLIC_VERCEL_ENV),
    tunnel: true, // envía por el propio dominio (lo sirve serveTunnelIntegration en el servidor)
    integrations: [Sentry.replayIntegration(), Sentry.feedbackIntegration(feedbackOptions)],
    replaysSessionSampleRate: sampling.replaysSession,
    replaysOnErrorSampleRate: sampling.replaysOnError,
  });

  // Contexto de sesión para segmentar errores (conexión, tamaño de pantalla); navegador y SO los pone Sentry
  type NetworkInformation = { effectiveType?: string; saveData?: boolean };
  const { connection } = navigator as Navigator & { connection?: NetworkInformation };
  Sentry.setTags(sessionContext({ connection, width: window.innerWidth }));
}

// Al pegar el enlace con la aplicación ya abierta no hay carga nueva. Este oyente se registra antes que los
// de Sentry, así que puede pararlos: no llegan a ver la dirección con el código.
window.addEventListener("popstate", (evento) => {
  if (apartarCodigo(window)) evento.stopImmediatePropagation();
});

// El código del enlace sale de la dirección antes de iniciar Sentry: en la carga que aún lo lleva, no se inicia.
if (!apartarCodigo(window)) iniciarSentry();

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
