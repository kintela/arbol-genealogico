// Quitar una pareja, dentro de la ficha entera: la confirmación se abre en su fila, los avisos sobreviven al
// repintado y el foco acaba en el título de la sección, que es de la ficha.
import { act, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ParejaDeFicha } from "@/features/arbol/domain/parejas-de-ficha";
import { quitarParejaAction } from "@/features/arbol/presentation/actions";
import { Ficha } from "@/features/arbol/presentation/Ficha";
import { Parejas } from "@/features/arbol/presentation/Parejas";
import { trail } from "@/shared/observability/track";
import { idDe } from "../../../../utils/persona-id";
import { renderWithProviders } from "../../../../utils/render";
import { ARBOL, persona } from "../application/datos";

vi.mock("next/navigation", () => ({ useRouter: () => ({ bfcacheId: "visita", refresh: vi.fn() }) }));
vi.mock("@/features/arbol/presentation/actions", () => ({
  anadirParejaAction: vi.fn(),
  cambiarParejaAction: vi.fn(),
  quitarParejaAction: vi.fn(),
}));
vi.mock("@/shared/observability/track", () => ({ trail: vi.fn() }));
vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn() }));

const JUAN = { ...persona("juan"), nombre: "Juan", apellidos: "Robles Mar" };
const MARTA = { ...persona("marta"), nombre: "Marta", apellidos: "Gil Sanz" };
const ID = "00000000-0000-4000-8000-0000000000c1";
const CASADOS = {
  persona: MARTA,
  pareja: { id: ID, personaAId: idDe("juan"), personaBId: idDe("marta"), tipo: "casados", inicio: null, fin: null },
} as unknown as ParejaDeFicha;

const FICHA = { persona: JUAN, progenitores: [], candidatos: [], puedeAnadirProgenitor: false };

function ficha(parejas: readonly ParejaDeFicha[] = [CASADOS], puedeEditar = true) {
  const seccion = <Parejas arbolId={ARBOL} persona={JUAN} parejas={parejas} candidatos={[]} puedeEditar={puedeEditar} />;
  return <Ficha arbolId={ARBOL} ficha={FICHA} puedeEditar={puedeEditar} parejas={seccion} />;
}
const pintar = () => renderWithProviders(ficha());

const PREGUNTA =
  "¿Quitar a Marta Gil Sanz como pareja de Juan Robles Mar? Se borrarán también el tipo y las fechas de la relación.";
const pedir = () => screen.getByRole("button", { name: "Quitar a Marta Gil Sanz como pareja" });
const confirmacion = () => screen.getByRole("group", { name: PREGUNTA });
const cancelar = () => within(confirmacion()).getByRole("button", { name: "Cancelar" });
const confirmar = () => within(confirmacion()).getByRole("button", { name: "Quitar pareja" });

beforeEach(() => {
  vi.mocked(quitarParejaAction).mockResolvedValue({ ok: true });
});

describe("pedir quitar una pareja", () => {
  it("pregunta antes y no cambia nada (RF-40)", async () => {
    const { user } = pintar();
    expect(screen.queryByText(PREGUNTA)).not.toBeInTheDocument();

    await user.click(pedir());

    expect(confirmacion()).toBeVisible();
    expect(quitarParejaAction).not.toHaveBeenCalled();
  });
});

describe("cancelar", () => {
  it("el foco pasa a «Cancelar» al preguntar y vuelve a «Quitar» al cancelar, sin enviar nada (RF-40)", async () => {
    const { user } = pintar();
    await user.tab();
    pedir().focus();
    await user.keyboard("{Enter}");
    expect(cancelar()).toHaveFocus();

    await user.keyboard("{Enter}");

    expect(screen.queryByText(PREGUNTA)).not.toBeInTheDocument();
    expect(pedir()).toHaveFocus();
    expect(quitarParejaAction).not.toHaveBeenCalled();
  });
});

const titulo = () => screen.getByRole("heading", { level: 2, name: "Parejas" });

async function quitar(user: ReturnType<typeof pintar>["user"]) {
  await user.click(pedir());
  await user.click(confirmar());
}

describe("confirmar", () => {
  it("envía la ficha, la otra persona y la pareja, se cierra y el foco va al título de la sección (RF-21)", async () => {
    const { user, rerender } = pintar();
    await user.click(pedir());
    confirmar().focus();

    await user.keyboard("{Enter}");

    expect(quitarParejaAction).toHaveBeenCalledExactlyOnceWith(ARBOL, idDe("juan"), expect.any(FormData));
    const enviado = vi.mocked(quitarParejaAction).mock.calls[0]![2];
    expect(Object.fromEntries(enviado.entries())).toEqual({ parejaId: ID, otraId: idDe("marta") });
    expect(trail).toHaveBeenCalledWith("arbol", "Quitar pareja");
    expect(screen.queryByText(PREGUNTA)).not.toBeInTheDocument();
    expect(titulo()).toHaveFocus();
    // Al repintar sin la fila, el foco sigue donde estaba
    rerender(ficha([]));
    expect(screen.getByText("No tiene parejas registradas.")).toBeVisible();
    expect(titulo()).toHaveFocus();
  });
});

type Rechazo = Extract<Awaited<ReturnType<typeof quitarParejaAction>>, { ok: false }>["motivo"];
const rechazar = (motivo: Rechazo) => vi.mocked(quitarParejaAction).mockResolvedValue({ ok: false, motivo });

const NUEVA = {
  persona: MARTA,
  pareja: { ...CASADOS.pareja, id: "00000000-0000-4000-8000-0000000000c2", tipo: "pareja", inicio: "1895" },
} as unknown as ParejaDeFicha;

describe("rechazos al quitar", () => {
  it("quitada y vuelta a crear: el aviso sigue y se ve la nueva, con sus datos (RF-39)", async () => {
    rechazar("pareja_no_disponible");
    const { user, rerender } = pintar();
    await quitar(user);

    rerender(ficha([NUEVA]));

    expect(screen.getByRole("alert")).toHaveTextContent("Esta pareja ya no existe.");
    expect(screen.getByText("pareja, inicio: 1895")).toBeVisible();
    expect(screen.queryByText(PREGUNTA)).not.toBeInTheDocument();
    expect(titulo()).toHaveFocus();
  });
});

describe("quitar sin permiso, sin ficha o sin sesión", () => {
  it("si ha pasado a Lector, el aviso sigue al repintar sin opciones (RF-26 y RF-34)", async () => {
    rechazar("sin_permiso");
    const { user, rerender } = pintar();
    await quitar(user);

    rerender(ficha([CASADOS], false));

    expect(screen.getByRole("alert")).toHaveTextContent("Tu rol en este árbol solo permite consultar.");
    expect(screen.queryByRole("button", { name: /Quitar/ })).not.toBeInTheDocument();
  });
});

describe("quitar con la sesión cerrada o sin ficha", () => {
  it("con la sesión cerrada avisa y la pareja sigue a la vista (RF-41)", async () => {
    rechazar("sin_sesion");
    const { user } = pintar();

    await quitar(user);

    expect(screen.getByRole("alert")).toHaveTextContent("Tu sesión se ha cerrado y no se ha guardado nada.");
    expect(confirmacion()).toBeVisible();
    expect(screen.getByRole("link", { name: "Marta Gil Sanz" })).toBeVisible();
    expect(titulo()).not.toHaveFocus();
  });

  it.each([
    ["arbol_no_disponible", "Este árbol no está disponible."],
    ["ficha_no_disponible", "Esta ficha ya no está disponible."],
  ] as const)("con %s, en lugar del botón queda ese aviso", async (motivo, mensaje) => {
    rechazar(motivo);
    const { user } = pintar();

    await quitar(user);

    expect(screen.getByRole("alert")).toHaveTextContent(mensaje);
    expect(screen.queryByRole("button", { name: /Quitar/ })).not.toBeInTheDocument();
  });
});

describe("quitar sin conexión o dos veces", () => {
  const MENSAJE = "No se ha podido confirmar que se haya quitado. Comprueba tu conexión.";

  it("lo dice, la pareja sigue a la vista y se puede reintentar (RF-44)", async () => {
    vi.mocked(quitarParejaAction).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const { user } = pintar();

    await quitar(user);

    expect(screen.getByRole("alert")).toHaveTextContent(MENSAJE);
    expect(screen.getByRole("link", { name: "Marta Gil Sanz" })).toBeVisible();
    await user.click(within(confirmacion()).getByRole("button", { name: "Reintentar" }));
    expect(quitarParejaAction).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(PREGUNTA)).not.toBeInTheDocument();
    expect(titulo()).toHaveFocus();
  });

  it("mientras la quita lo indica, y no admite un segundo envío ni cancelar (RF-35 y RF-40)", async () => {
    let responder!: (resultado: { ok: true }) => void;
    vi.mocked(quitarParejaAction).mockReturnValue(new Promise((resolver) => (responder = resolver)));
    const { user } = pintar();
    await user.click(pedir());

    await user.dblClick(confirmar());
    await user.click(cancelar());

    expect(within(confirmacion()).getByRole("status")).toHaveTextContent("Quitando la pareja…");
    expect(confirmar()).toHaveAttribute("aria-disabled", "true");
    expect(cancelar()).toHaveAttribute("aria-disabled", "true");
    expect(quitarParejaAction).toHaveBeenCalledOnce();
    await act(async () => responder({ ok: true }));
    expect(screen.queryByText(PREGUNTA)).not.toBeInTheDocument();
  });
});

describe("volver a preguntar", () => {
  it("empieza de cero, sin el fallo del intento cancelado", async () => {
    vi.mocked(quitarParejaAction).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const { user } = pintar();
    await quitar(user);

    await user.click(cancelar());
    await user.click(pedir());

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(cancelar()).toHaveFocus();
  });
});
