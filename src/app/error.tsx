"use client";

import { useEffect } from "react";
import { ErrorFallback } from "@/shared/components/ErrorFallback";
import { reportError } from "@/shared/observability/report";

// Error en una página: el layout sigue en pie y el usuario puede reintentar (global-error es el último recurso).
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportError(error);
  }, [error]);

  return (
    <main>
      <ErrorFallback error={error} onRetry={reset} />
    </main>
  );
}
