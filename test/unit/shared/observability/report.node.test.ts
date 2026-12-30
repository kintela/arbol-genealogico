import * as Sentry from "@sentry/nextjs";
import { describe, expect, it, vi } from "vitest";
import { askFeedback, canAskFeedback, flushReports, reportError } from "@/shared/observability/report";

vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn(), getFeedback: vi.fn(), lastEventId: vi.fn(), flush: vi.fn() }));

const fakeForm = () => ({ appendToDom: vi.fn(), open: vi.fn() });

describe("reporte a Sentry", () => {
  it("envía el error con su funcionalidad y el árbol de componentes y devuelve el id", () => {
    vi.mocked(Sentry.captureException).mockReturnValue("evento-1");
    const error = new Error("x");
    expect(reportError(error, { feature: "cart", componentStack: "at Cart" })).toBe("evento-1");
    expect(Sentry.captureException).toHaveBeenCalledWith(error, {
      tags: { feature: "cart" },
      contexts: { react: { componentStack: "at Cart" } },
    });
  });

  it("sin contexto envía el error tal cual", () => {
    reportError("raro");
    expect(Sentry.captureException).toHaveBeenCalledWith("raro", { tags: undefined, contexts: undefined });
  });

  it("solo ofrece feedback donde Sentry está activo", () => {
    expect(canAskFeedback()).toBe(false);
    vi.mocked(Sentry.getFeedback).mockReturnValue({} as ReturnType<typeof Sentry.getFeedback>);
    expect(canAskFeedback()).toBe(true);
  });

  it("abre el formulario de feedback ligado al error", async () => {
    const form = fakeForm();
    const createForm = vi.fn().mockResolvedValue(form);
    vi.mocked(Sentry.getFeedback).mockReturnValue({ createForm } as unknown as ReturnType<typeof Sentry.getFeedback>);
    await askFeedback("evento-1");
    expect(createForm).toHaveBeenCalledWith({ tags: { error_event_id: "evento-1" } });
    expect(form.appendToDom).toHaveBeenCalledOnce();
    expect(form.open).toHaveBeenCalledOnce();
  });

  it("sin id usa el último error enviado, y si no hay ninguno abre el formulario sin ligar", async () => {
    const createForm = vi.fn().mockResolvedValue(fakeForm());
    vi.mocked(Sentry.getFeedback).mockReturnValue({ createForm } as unknown as ReturnType<typeof Sentry.getFeedback>);
    vi.mocked(Sentry.lastEventId).mockReturnValueOnce("ultimo");
    await askFeedback();
    expect(createForm).toHaveBeenLastCalledWith({ tags: { error_event_id: "ultimo" } });
    await askFeedback();
    expect(createForm).toHaveBeenLastCalledWith({ tags: {} });
  });

  it("sin Sentry activo no hace nada", async () => {
    await expect(askFeedback("evento-1")).resolves.toBeUndefined();
  });
});

describe("flushReports", () => {
  it("espera a que salgan los eventos pendientes, como mucho 2 segundos", async () => {
    await flushReports();

    expect(Sentry.flush).toHaveBeenCalledWith(2000);
  });
});
