"use client";

import { unstable_rethrow } from "next/navigation";
import { Component, startTransition, type ErrorInfo, type ReactNode } from "react";
import { classifyError, factsOf } from "@/shared/observability/errors";
import { reportError } from "@/shared/observability/report";
import { estaSaliendo } from "@/shared/utils/salida";
import { ErrorFallback } from "./ErrorFallback";

type Props = {
  feature: string;
  children: ReactNode;
  fallback?: ReactNode;
  /** Sustituye al texto del respaldo por defecto, que conserva «Reintentar». */
  mensaje?: string;
  onRetry?: () => void;
};
type State = { error: Error | null; eventId?: string };

/**
 * Aísla los errores de una funcionalidad (degradación elegante): se reporta con su feature, se muestra
 * la UI de respaldo y el resto de la app sigue funcionando. <FeatureBoundary feature="cart"><Cart /></FeatureBoundary>
 */
export class FeatureBoundary extends Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    // Al salir de la página, un fallo de red es la descarga que el propio navegador corta
    if (estaSaliendo() && classifyError(factsOf(error)).type === "network") return;
    const eventId = reportError(error, { feature: this.props.feature, componentStack: info.componentStack ?? undefined });
    this.setState({ eventId });
  }

  private readonly clear = () => this.setState({ error: null, eventId: undefined });

  private readonly reset = () => {
    const { onRetry } = this.props;
    if (!onRetry) return this.clear();
    // En la misma transición: la UI de respaldo sigue hasta que llegan los datos nuevos
    startTransition(() => {
      onRetry();
      this.clear();
    });
  };

  override render() {
    const { error, eventId } = this.state;
    if (!error) return this.props.children;
    unstable_rethrow(error); // una redirección de Next no es un fallo: la atiende Next, más arriba
    const { fallback, mensaje } = this.props;
    return fallback ?? <ErrorFallback error={error} eventId={eventId} mensaje={mensaje} onRetry={this.reset} />;
  }
}
