import { act, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { quitarProgenitorAction } from "@/features/arbol/presentation/actions";
import { QuitarProgenitor } from "@/features/arbol/presentation/QuitarProgenitor";
import { reportError } from "@/shared/observability/report";
import { trail } from "@/shared/observability/track";
import { renderWithProviders } from "../../../../utils/render";
import { idDe } from "../../../../utils/persona-id";
import { ARBOL } from "../application/datos";

vi.mock("next/navigation", () => ({ useRouter: () => ({ bfcacheId: "visita" }) }));
vi.mock("@/features/arbol/presentation/actions", () => ({ quitarProgenitorAction: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trail: vi.fn() }));
vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn() }));

const LUIS = { id: idDe("luis"), nombre: "Luis", apellidos: "Gil", nacimiento: null, defuncion: null };

const boton = () => screen.getByRole("button", { name: "Quitar a Luis Gil" });
const pintar = () => renderWithProviders(<QuitarProgenitor arbolId={ARBOL} hijoId={idDe("ana")} progenitor={LUIS} />);

describe("QuitarProgenitor", () => {
  beforeEach(() => {
    vi.mocked(quitarProgenitorAction).mockResolvedValue({ ok: true });
  });

  it("quita a ese progenitor, con teclado, y deja el rastro", async () => {
    const { user } = pintar();
    await user.tab();
    expect(boton()).toHaveFocus();
    await user.keyboard("{Enter}");

    expect(quitarProgenitorAction).toHaveBeenCalledExactlyOnceWith(ARBOL, idDe("ana"), idDe("luis"));
    expect(trail).toHaveBeenCalledWith("arbol", "Quitar progenitor");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("si la ficha ya no existe, lo dice y ofrece volver a la lista", async () => {
    vi.mocked(quitarProgenitorAction).mockResolvedValue({ ok: false, motivo: "ficha_no_disponible" });
    const { user } = pintar();
    await user.click(boton());

    expect(screen.getByRole("alert")).toHaveTextContent("Esta ficha ya no está disponible.");
    expect(screen.getByRole("link", { name: "Volver a la lista" })).toHaveAttribute("href", `/arboles/${ARBOL}`);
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

describe("quitar un progenitor sin acceso", () => {
  it("con la sesión cerrada avisa, deja la opción y al volver a pulsar lo quita (RF-48)", async () => {
    vi.mocked(quitarProgenitorAction).mockResolvedValueOnce({ ok: false, motivo: "sin_sesion" }).mockResolvedValue({ ok: true });
    const { user } = pintar();
    await user.click(boton());

    expect(screen.getByRole("alert")).toHaveTextContent("Tu sesión se ha cerrado y no se ha guardado nada.");
    expect(screen.getByRole("link", { name: "Iniciar sesión en otra pestaña" })).toHaveAttribute("target", "_blank");
    await user.click(boton());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("si el árbol ya no es suyo, lo dice (RF-27)", async () => {
    vi.mocked(quitarProgenitorAction).mockResolvedValue({ ok: false, motivo: "arbol_no_disponible" });
    const { user } = pintar();
    await user.click(boton());

    expect(screen.getByRole("alert")).toHaveTextContent("Este árbol no está disponible.");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("si su rol solo permite consultar, lo dice (RF-24)", async () => {
    vi.mocked(quitarProgenitorAction).mockResolvedValue({ ok: false, motivo: "sin_permiso" });
    const { user } = pintar();
    await user.click(boton());

    expect(screen.getByRole("alert")).toHaveTextContent("Tu rol en este árbol solo permite consultar.");
  });
});
