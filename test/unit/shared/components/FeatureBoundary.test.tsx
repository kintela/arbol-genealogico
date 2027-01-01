import { screen } from "@testing-library/react";
import { redirect } from "next/navigation";
import { Component, Suspense, use, useState, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ErrorFallback } from "@/shared/components/ErrorFallback";
import { FeatureBoundary } from "@/shared/components/FeatureBoundary";
import { askFeedback, canAskFeedback, reportError } from "@/shared/observability/report";
import { renderWithProviders } from "../../../utils/render";

vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn(), canAskFeedback: vi.fn(), askFeedback: vi.fn() }));

let shouldFail = true;
function Cart() {
  if (shouldFail) throw new Error("Test error boundary - intentional");
  return <p>Carrito con 2 productos</p>;
}

describe("FeatureBoundary", () => {
  beforeEach(() => {
    shouldFail = true;
    vi.spyOn(console, "error").mockImplementation(() => {}); // React registra el error capturado
    vi.mocked(reportError).mockReturnValue("evento-1");
  });

  it("aísla el error: muestra la UI de respaldo y el resto de la página sigue", () => {
    renderWithProviders(
      <>
        <h1>Tienda</h1>
        <FeatureBoundary feature="cart"><Cart /></FeatureBoundary>
      </>,
    );
    expect(screen.getByRole("heading", { name: "Tienda" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Algo ha fallado en esta sección");
  });

  it("reporta el error con su funcionalidad y el árbol de componentes", () => {
    renderWithProviders(<FeatureBoundary feature="cart"><Cart /></FeatureBoundary>);
    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Test error boundary - intentional" }),
      { feature: "cart", componentStack: expect.stringContaining("Cart") },
    );
  });

  it("al reintentar vuelve a pintar la funcionalidad", async () => {
    const { user } = renderWithProviders(<FeatureBoundary feature="cart"><Cart /></FeatureBoundary>);
    shouldFail = false;
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(screen.getByText("Carrito con 2 productos")).toBeInTheDocument();
  });

  it("al reintentar ejecuta onRetry antes de volver a pintar", async () => {
    const onRetry = vi.fn(() => {
      shouldFail = false;
    });
    const { user } = renderWithProviders(<FeatureBoundary feature="cart" onRetry={onRetry}><Cart /></FeatureBoundary>);
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(onRetry).toHaveBeenCalledOnce();
    expect(screen.getByText("Carrito con 2 productos")).toBeInTheDocument();
  });

  it("mantiene la UI de respaldo mientras llegan los datos nuevos (misma transición)", async () => {
    const pendiente = new Promise<never>(() => {});
    function Datos({ reintentado }: { reintentado: boolean }) {
      if (reintentado) use(pendiente);
      return <Cart />;
    }
    function Pagina() {
      const [reintentado, setReintentado] = useState(false);
      return (
        <Suspense fallback={<p>Cargando</p>}>
          <FeatureBoundary feature="cart" onRetry={() => setReintentado(true)}><Datos reintentado={reintentado} /></FeatureBoundary>
        </Suspense>
      );
    }
    const { user } = renderWithProviders(<Pagina />);
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(screen.queryByText("Cargando")).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("acepta una UI de respaldo propia", () => {
    renderWithProviders(<FeatureBoundary feature="cart" fallback={<p>Carrito no disponible</p>}><Cart /></FeatureBoundary>);
    expect(screen.getByText("Carrito no disponible")).toBeInTheDocument();
  });

  it("con un mensaje propio lo muestra, y conserva «Reintentar»", async () => {
    const { user } = renderWithProviders(<FeatureBoundary feature="cart" mensaje="No se ha podido cargar el carrito."><Cart /></FeatureBoundary>);

    expect(screen.getByRole("alert")).toHaveTextContent("No se ha podido cargar el carrito.");
    expect(screen.getByRole("alert")).not.toHaveTextContent("Algo ha fallado");
    shouldFail = false;
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(screen.getByText("Carrito con 2 productos")).toBeInTheDocument();
  });

  it("deja contar qué pasó, ligado al error, si hay feedback", async () => {
    vi.mocked(canAskFeedback).mockReturnValue(true);
    const { user } = renderWithProviders(<FeatureBoundary feature="cart"><Cart /></FeatureBoundary>);
    await user.click(screen.getByRole("button", { name: "Contar qué pasó" }));
    expect(askFeedback).toHaveBeenCalledWith("evento-1");
  });

  it("sin feedback disponible no ofrece contarlo", () => {
    renderWithProviders(<FeatureBoundary feature="cart"><Cart /></FeatureBoundary>);
    expect(screen.queryByRole("button", { name: "Contar qué pasó" })).not.toBeInTheDocument();
  });
});

describe("ErrorFallback", () => {
  it("ante un chunk que no carga (versión nueva) ofrece recargar", async () => {
    const onReload = vi.fn();
    const { user } = renderWithProviders(
      <ErrorFallback error={Object.assign(new Error("Loading chunk 7 failed."), { name: "ChunkLoadError" })} onRetry={vi.fn()} onReload={onReload} />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Hay una versión nueva");
    await user.click(screen.getByRole("button", { name: "Recargar" }));
    expect(onReload).toHaveBeenCalledOnce();
  });

  it("ante un fallo de red pide revisar la conexión", () => {
    renderWithProviders(<ErrorFallback error={new TypeError("Failed to fetch")} onRetry={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Comprueba tu conexión");
  });

  it("recarga la página por defecto", async () => {
    const reload = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload });
    function Harness() {
      const [error] = useState(() => Object.assign(new Error("x"), { name: "ChunkLoadError" }));
      return <ErrorFallback error={error} onRetry={vi.fn()} />;
    }
    const { user } = renderWithProviders(<Harness />);
    await user.click(screen.getByRole("button", { name: "Recargar" }));
    expect(reload).toHaveBeenCalledOnce();
  });
});

describe("FeatureBoundary con una redirección de Next", () => {
  beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));

  it("la deja pasar: no es un fallo de la sección (RF-11)", () => {
    const Redirige = () => redirect("/entrar");
    const Arriba = class AtiendeRedirecciones extends Component<{ children: ReactNode }, { destino?: string }> {
      override state: { destino?: string } = {};
      static getDerivedStateFromError(error: { digest?: string }) {
        return { destino: error.digest };
      }
      override render() {
        return this.state.destino ? <p>{this.state.destino}</p> : this.props.children;
      }
    };

    renderWithProviders(
      <Arriba>
        <FeatureBoundary feature="arbol"><Redirige /></FeatureBoundary>
      </Arriba>,
    );

    expect(screen.getByText(/NEXT_REDIRECT.*\/entrar/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(reportError).not.toHaveBeenCalled();
  });
});
