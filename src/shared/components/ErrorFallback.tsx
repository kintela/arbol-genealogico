"use client";

import { classifyError, factsOf } from "@/shared/observability/errors";
import { askFeedback, canAskFeedback } from "@/shared/observability/report";

type Props = { error: Error; eventId?: string; mensaje?: string; onRetry: () => void; onReload?: () => void };

const reloadPage = () => window.location.reload();

// UI de respaldo según el tipo de error: el usuario sabe qué pasa y qué puede hacer.
export function ErrorFallback({ error, eventId, mensaje, onRetry, onReload = reloadPage }: Props) {
  const { type } = classifyError(factsOf(error));
  if (type === "chunk") {
    return (
      <div role="alert">
        <p>Hay una versión nueva de la aplicación.</p>
        <button type="button" onClick={onReload}>Recargar</button>
      </div>
    );
  }
  return (
    <div role="alert">
      <p>{mensaje ?? (type === "network" ? "No hemos podido conectar. Comprueba tu conexión." : "Algo ha fallado en esta sección. El resto de la aplicación sigue funcionando.")}</p>
      <button type="button" onClick={onRetry}>Reintentar</button>
      {canAskFeedback() && (
        <button type="button" onClick={() => void askFeedback(eventId)}>Contar qué pasó</button>
      )}
    </div>
  );
}
