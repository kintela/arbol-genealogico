import { render, type RenderOptions } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement, ReactNode } from "react";

// Los mismos providers que envuelven la app (CartProvider, AuthProvider...): añádelos aquí
// cuando existan para que los tests de integración rendericen con el contexto real.
function Providers({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function renderWithProviders(ui: ReactElement, options?: Omit<RenderOptions, "wrapper">) {
  return { user: userEvent.setup(), ...render(ui, { wrapper: Providers, ...options }) };
}
