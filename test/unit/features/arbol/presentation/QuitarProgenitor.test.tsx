import { act, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { quitarProgenitorAction } from "@/features/arbol/presentation/actions";
import { QuitarProgenitor } from "@/features/arbol/presentation/QuitarProgenitor";
import { reportError } from "@/shared/observability/report";
import { trail } from "@/shared/observability/track";
import { renderWithProviders } from "../../../../utils/render";

vi.mock("next/navigation", () => ({ useRouter: () => ({ bfcacheId: "visita" }) }));
vi.mock("@/features/arbol/presentation/actions", () => ({ quitarProgenitorAction: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trail: vi.fn() }));
vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn() }));

const LUIS = { id: "luis", nombre: "Luis", apellidos: "Gil", nacimiento: null, defuncion: null };

const boton = () => screen.getByRole("button", { name: "Quitar a Luis Gil" });
const pintar = () => renderWithProviders(<QuitarProgenitor hijoId="ana" progenitor={LUIS} />);

describe("QuitarProgenitor", () => {
  beforeEach(() => {
    vi.mocked(quitarProgenitorAction).mockResolvedValue({ ok: true });
  });

  it("quita a ese progenitor, con teclado, y deja el rastro", async () => {
    const { user } = pintar();
    await user.tab();
    expect(boton()).toHaveFocus();
    await user.keyboard("{Enter}");

    expect(quitarProgenitorAction).toHaveBeenCalledExactlyOnceWith("ana", "luis");
    expect(trail).toHaveBeenCalledWith("arbol", "Quitar progenitor");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("si la ficha ya no existe, lo dice y ofrece volver a la lista", async () => {
    vi.mocked(quitarProgenitorAction).mockResolvedValue({ ok: false, motivo: "ficha_no_disponible" });
    const { user } = pintar();
    await user.click(boton());

    expect(screen.getByRole("alert")).toHaveTextContent("Esta ficha ya no está disponible.");
    expect(screen.getByRole("link", { name: "Volver a la lista" })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("button", { name: "Quitar a Luis Gil" })).not.toBeInTheDocument();
  });

  it("si no hay conexión reporta el fallo, mantiene el progenitor y permite reintentar", async () => {
    const fallo = new TypeError("Failed to fetch");
    vi.mocked(quitarProgenitorAction).mockRejectedValueOnce(fallo);
    const { user } = pintar();
    await user.click(boton());

    expect(screen.getByRole("alert")).toHaveTextContent("No se ha podido confirmar que se haya quitado. Comprueba tu conexión.");
    expect(reportError).toHaveBeenCalledWith(fallo, { feature: "arbol" });
    expect(boton()).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(quitarProgenitorAction).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("mientras quita lo indica y no admite un segundo envío", async () => {
    let responder!: (resultado: { ok: true }) => void;
    vi.mocked(quitarProgenitorAction).mockReturnValue(new Promise((resolver) => (responder = resolver)));
    const { user } = pintar();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    await user.dblClick(boton());

    expect(screen.getByRole("status")).toHaveTextContent("Quitando el progenitor…");
    expect(boton()).toHaveAttribute("aria-disabled", "true");
    expect(quitarProgenitorAction).toHaveBeenCalledOnce();
    await act(async () => responder({ ok: true }));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});
