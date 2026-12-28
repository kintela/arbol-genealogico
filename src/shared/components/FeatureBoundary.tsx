"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";
import { reportError } from "@/shared/observability/report";
import { ErrorFallback } from "./ErrorFallback";

type Props = { feature: string; children: ReactNode; fallback?: ReactNode };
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
    const eventId = reportError(error, { feature: this.props.feature, componentStack: info.componentStack ?? undefined });
    this.setState({ eventId });
  }

  private readonly reset = () => this.setState({ error: null, eventId: undefined });

  override render() {
    const { error, eventId } = this.state;
    if (!error) return this.props.children;
    return this.props.fallback ?? <ErrorFallback error={error} eventId={eventId} onRetry={this.reset} />;
  }
}
