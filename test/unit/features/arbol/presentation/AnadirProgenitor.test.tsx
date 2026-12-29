import { act, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import { anadirProgenitorAction } from "@/features/arbol/presentation/actions";
import { AnadirProgenitor } from "@/features/arbol/presentation/AnadirProgenitor";
import { reportError } from "@/shared/observability/report";
import { trail } from "@/shared/observability/track";
import { renderWithProviders } from "../../../../utils/render";

vi.mock("next/navigation", () => ({ useRouter: () => ({ bfcacheId: "visita" }) }));
vi.mock("@/features/arbol/presentation/actions", () => ({ anadirProgenitorAction: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trail: vi.fn() }));
vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn() }));

const LUIS = { id: "luis", nombre: "Luis", apellidos: "Gil", nacimiento: "1840" as FechaParcial, defuncion: null };
const EVA = { id: "eva", nombre: "Eva", apellidos: "", nacimiento: null, defuncion: null };

const ANA = { id: "ana", nombre: "Ana", apellidos: "Robles", nacimiento: "1867" as FechaParcial, defuncion: null };

const selector = () => screen.getByRole("combobox", { name: "Progenitor" });
const boton = () => screen.getByRole("button", { name: "Añadir progenitor" });
const pintar = () => renderWithProviders(<AnadirProgenitor hijo={ANA} candidatos={[LUIS, EVA]} />);
const enviado = () => Object.fromEntries(vi.mocked(anadirProgenitorAction).mock.calls[0]![1].entries());

describe("AnadirProgenitor", () => {
  beforeEach(() => {
    vi.mocked(anadirProgenitorAction).mockResolvedValue({ ok: true });
  });

  it("añade a la persona elegida, con teclado, y deja el rastro", async () => {
    const { user } = pintar();
    await user.selectOptions(selector(), "Eva");
    boton().focus();
    await user.keyboard("{Enter}");

    expect(anadirProgenitorAction).toHaveBeenCalledExactlyOnceWith("ana", expect.any(FormData));
    expect(enviado()).toEqual({ progenitorId: "eva" });
    expect(trail).toHaveBeenCalledWith("arbol", "Añadir progenitor");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it.each([
    ["uno_mismo", "Una persona no puede ser su propio progenitor."],
    ["vinculo_repetido", "Esa persona ya consta como progenitor."],
    ["maximo_progenitores", "Ya tiene 2 progenitores. Quita uno antes de añadir otro."],
    ["ciclo", "No se puede añadir: esa persona es descendiente y se crearía un ciclo."],
  ] as const)("explica junto a la acción el rechazo %s", async (motivo, mensaje) => {
    vi.mocked(anadirProgenitorAction).mockResolvedValue({ ok: false, motivo });
    const { user } = pintar();
    await user.click(boton());

    expect(screen.getByRole("alert")).toHaveTextContent(mensaje);
    expect(boton()).toHaveAccessibleDescription(mensaje);
  });

  it("si el progenitor elegido ya no existe, lo nombra", async () => {
    vi.mocked(anadirProgenitorAction).mockResolvedValue({ ok: false, motivo: "progenitor_no_disponible" });
    const { user } = pintar();
    await user.selectOptions(selector(), "Luis Gil n. 1840");
    await user.click(boton());

    expect(screen.getByRole("alert")).toHaveTextContent("Luis Gil ya no está disponible.");
  });

  it("si no puede ser 12 años mayor, nombra a los dos junto a la acción", async () => {
    vi.mocked(anadirProgenitorAction).mockResolvedValue({ ok: false, motivo: "edad_minima" });
    const { user } = pintar();
    await user.selectOptions(selector(), "Luis Gil n. 1840");
    await user.click(boton());

    const mensaje = "No se puede añadir: Luis Gil tiene que ser al menos 12 años mayor que Ana Robles.";
    expect(screen.getByRole("alert")).toHaveTextContent(mensaje);
    expect(boton()).toHaveAccessibleDescription(mensaje);
  });

  it("si la ficha ya no existe, lo dice y ofrece volver a la lista", async () => {
    vi.mocked(anadirProgenitorAction).mockResolvedValue({ ok: false, motivo: "ficha_no_disponible" });
    const { user } = pintar();
    await user.click(boton());

    expect(screen.getByRole("alert")).toHaveTextContent("Esta ficha ya no está disponible.");
    expect(screen.getByRole("link", { name: "Volver a la lista" })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("button", { name: "Añadir progenitor" })).not.toBeInTheDocument();
  });

  it("si no hay conexión reporta el fallo, conserva la selección y permite reintentar", async () => {
    const fallo = new TypeError("Failed to fetch");
    vi.mocked(anadirProgenitorAction).mockRejectedValueOnce(fallo);
    const { user } = pintar();
    await user.selectOptions(selector(), "Eva");
    await user.click(boton());

    expect(screen.getByRole("alert")).toHaveTextContent("No se ha podido confirmar el guardado. Comprueba tu conexión.");
    expect(reportError).toHaveBeenCalledWith(fallo, { feature: "arbol" });
    expect(selector()).toHaveValue("eva");
    await user.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(anadirProgenitorAction).toHaveBeenCalledTimes(2);
    expect(Object.fromEntries(vi.mocked(anadirProgenitorAction).mock.calls[1]![1].entries())).toEqual({ progenitorId: "eva" });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("mientras añade lo indica y no admite un segundo envío", async () => {
    let responder!: (resultado: { ok: true }) => void;
    vi.mocked(anadirProgenitorAction).mockReturnValue(new Promise((resolver) => (responder = resolver)));
    const { user } = pintar();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    await user.dblClick(boton());

    expect(screen.getByRole("status")).toHaveTextContent("Añadiendo el progenitor…");
    expect(boton()).toHaveAttribute("aria-disabled", "true");
    expect(anadirProgenitorAction).toHaveBeenCalledOnce();
    await act(async () => responder({ ok: true }));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});
