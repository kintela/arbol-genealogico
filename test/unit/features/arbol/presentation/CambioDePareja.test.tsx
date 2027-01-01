// El cambio de una pareja, desde la sección entera: se abre en su fila y sus avisos sobreviven al repintado.
import { act, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ResultadoDeCambio } from "@/features/arbol/application/cambiar-pareja";
import type { Denegado } from "@/features/arbol/application/aplicar";
import type { ParejaDeFicha } from "@/features/arbol/domain/parejas-de-ficha";
import { cambiarParejaAction } from "@/features/arbol/presentation/actions";
import { Parejas } from "@/features/arbol/presentation/Parejas";
import { trail } from "@/shared/observability/track";
import { idDe } from "../../../../utils/persona-id";
import { renderWithProviders } from "../../../../utils/render";
import { ARBOL, persona } from "../application/datos";

vi.mock("next/navigation", () => ({ useRouter: () => ({ bfcacheId: "visita" }) }));
vi.mock("@/features/arbol/presentation/actions", () => ({ anadirParejaAction: vi.fn(), cambiarParejaAction: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trail: vi.fn() }));
vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn() }));

const JUAN = { ...persona("juan"), nombre: "Juan", apellidos: "Robles Mar" };
const MARTA = { ...persona("marta"), nombre: "Marta", apellidos: "Gil Sanz" };
const ID = "00000000-0000-4000-8000-0000000000c1";
const SEPARADOS = {
  persona: MARTA,
  pareja: { id: ID, personaAId: idDe("juan"), personaBId: idDe("marta"), tipo: "separados", inicio: "1890-05", fin: "1900" },
} as unknown as ParejaDeFicha;

type Props = Partial<ComponentProps<typeof Parejas>>;
const seccion = (cambios: Props = {}) => (
  <Parejas arbolId={ARBOL} persona={JUAN} parejas={[SEPARADOS]} candidatos={[]} puedeEditar {...cambios} />
);
const pintar = (cambios?: Props) => renderWithProviders(seccion(cambios));

const abrir = () => screen.getByRole("button", { name: "Cambiar la relación con Marta Gil Sanz" });
const formulario = () => screen.getByRole("form", { name: "Cambiar la relación con Marta Gil Sanz" });
const tipo = () => within(formulario()).getByRole("combobox", { name: "Tipo de relación" });
const inicio = () => within(formulario()).getByRole("textbox", { name: "Fecha de inicio" });
const fin = () => within(formulario()).getByRole("textbox", { name: "Fecha de fin" });

describe("abrir el cambio de una pareja", () => {
  it("trae los datos guardados y no tiene campo de persona (RF-20)", async () => {
    const { user } = pintar();
    expect(screen.queryByRole("form")).not.toBeInTheDocument();

    await user.click(abrir());

    expect(tipo()).toHaveValue("separados");
    expect(inicio()).toHaveValue("1890-05");
    expect(fin()).toHaveValue("1900");
    expect(within(formulario()).queryByRole("combobox", { name: "Persona" })).not.toBeInTheDocument();
  });

  it("sin fechas guardadas, los dos campos van vacíos", async () => {
    const sinFechas = { persona: MARTA, pareja: { ...SEPARADOS.pareja, inicio: null, fin: null } };
    const { user } = pintar({ parejas: [sinFechas] });

    await user.click(abrir());

    expect(inicio()).toHaveValue("");
    expect(fin()).toHaveValue("");
  });
});

const guardar = () => within(formulario()).getByRole("button", { name: "Guardar cambios" });
const enviado = (vez = 0) => Object.fromEntries(vi.mocked(cambiarParejaAction).mock.calls[vez]![2].entries());

type Usuario = ReturnType<typeof pintar>["user"];

/** Abre el cambio, elige «casados» y borra el fin. */
async function cambiarACasados(user: Usuario) {
  await user.click(abrir());
  await user.selectOptions(tipo(), "casados");
  await user.clear(fin());
  await user.click(guardar());
}

beforeEach(() => {
  vi.mocked(cambiarParejaAction).mockResolvedValue({ ok: true });
});

describe("guardar el cambio de una pareja", () => {
  it("envía lo del formulario, deja el rastro, se cierra y devuelve el foco a su botón (RF-20)", async () => {
    const { user } = pintar();

    await cambiarACasados(user);

    expect(cambiarParejaAction).toHaveBeenCalledExactlyOnceWith(ARBOL, idDe("juan"), expect.any(FormData));
    expect(enviado()).toEqual({ parejaId: ID, tipo: "casados", inicio: "1890-05", fin: "" });
    expect(trail).toHaveBeenCalledWith("arbol", "Cambiar pareja");
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
    expect(abrir()).toHaveFocus();
  });
});

const rechazar = (rechazo: Extract<ResultadoDeCambio, { ok: false }> | Denegado) =>
  vi.mocked(cambiarParejaAction).mockResolvedValue(rechazo);

describe("rechazos de los campos al cambiar", () => {
  it("cada motivo va junto a su campo y lo escrito se conserva (RF-18 y RF-34)", async () => {
    rechazar({
      ok: false,
      motivo: "datos_no_validos",
      errores: { tipo: "no_admitido", inicio: "antes_de_nacer" },
      nombrados: { inicio: MARTA },
    });
    const { user } = pintar();

    await cambiarACasados(user);

    expect(tipo()).toHaveAccessibleDescription("Elige un tipo de relación.");
    expect(inicio()).toHaveAccessibleDescription(
      expect.stringContaining("La fecha de inicio no encaja: es anterior al nacimiento de Marta Gil Sanz."),
    );
    expect(tipo()).toHaveValue("casados");
    expect(fin()).toHaveValue("");
  });
});

const NUEVA = {
  persona: MARTA,
  pareja: { ...SEPARADOS.pareja, id: "00000000-0000-4000-8000-0000000000c2", tipo: "pareja", inicio: "1895", fin: null },
} as unknown as ParejaDeFicha;

describe("cambiar una pareja que ya no existe", () => {
  it.each([
    ["sin ninguna en su lugar (RF-23)", []],
    ["con otra creada después, que se enseña con sus datos (RF-39)", [NUEVA]],
  ])("%s: el aviso sigue aunque la fila desaparezca", async (_caso, parejas) => {
    rechazar({ ok: false, motivo: "pareja_no_disponible" });
    const { user, rerender } = pintar();
    await cambiarACasados(user);

    rerender(seccion({ parejas }));

    expect(screen.getByRole("alert")).toHaveTextContent("Esta pareja ya no existe.");
    expect(screen.queryByRole("form", { name: /Cambiar/ })).not.toBeInTheDocument();
  });
});

describe("cancelar el cambio", () => {
  it("se cierra sin enviar nada y devuelve el foco a su botón; al reabrirlo, los datos guardados", async () => {
    const { user } = pintar();
    await user.click(abrir());
    await user.selectOptions(tipo(), "casados");

    await user.click(within(formulario()).getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("form")).not.toBeInTheDocument();
    expect(abrir()).toHaveFocus();
    expect(cambiarParejaAction).not.toHaveBeenCalled();
    await user.click(abrir());
    expect(tipo()).toHaveValue("separados");
  });
});

describe("cambiar sin acceso, sin ficha o sin conexión", () => {
  it("un Lector no tiene con qué abrirlo (RF-25)", () => {
    pintar({ puedeEditar: false });

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("si ha pasado a Lector, el aviso sigue al repintar sin formulario (RF-26 y RF-34)", async () => {
    rechazar({ ok: false, motivo: "sin_permiso" });
    const { user, rerender } = pintar();
    await cambiarACasados(user);

    rerender(seccion({ puedeEditar: false }));

    expect(screen.getByRole("alert")).toHaveTextContent("Tu rol en este árbol solo permite consultar.");
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
  });

  it("con la sesión cerrada avisa y conserva lo elegido (RF-41)", async () => {
    rechazar({ ok: false, motivo: "sin_sesion" });
    const { user } = pintar();

    await cambiarACasados(user);

    expect(screen.getByRole("alert")).toHaveTextContent("Tu sesión se ha cerrado y no se ha guardado nada.");
    expect(tipo()).toHaveValue("casados");
  });

  it.each([
    ["arbol_no_disponible", "Este árbol no está disponible."],
    ["ficha_no_disponible", "Esta ficha ya no está disponible."],
  ] as const)("con %s, en lugar del formulario queda ese aviso", async (motivo, mensaje) => {
    rechazar({ ok: false, motivo });
    const { user } = pintar();

    await cambiarACasados(user);

    expect(screen.getByRole("alert")).toHaveTextContent(mensaje);
    expect(screen.queryByRole("button", { name: "Guardar cambios" })).not.toBeInTheDocument();
  });

  it("sin conexión lo dice, conserva lo escrito y permite reintentar (RF-44)", async () => {
    vi.mocked(cambiarParejaAction).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const { user } = pintar();

    await cambiarACasados(user);

    expect(screen.getByRole("alert")).toHaveTextContent("No se ha podido confirmar el guardado. Comprueba tu conexión.");
    expect(tipo()).toHaveValue("casados");
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(enviado(1)).toEqual({ parejaId: ID, tipo: "casados", inicio: "1890-05", fin: "" });
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
  });

  it("mientras guarda lo indica y no admite un segundo envío (RF-35)", async () => {
    let responder!: (resultado: { ok: true }) => void;
    vi.mocked(cambiarParejaAction).mockReturnValue(new Promise((resolver) => (responder = resolver)));
    const { user } = pintar();
    await user.click(abrir());

    await user.dblClick(guardar());

    expect(within(formulario()).getByRole("status")).toHaveTextContent("Guardando la pareja…");
    expect(guardar()).toHaveAttribute("aria-disabled", "true");
    expect(cambiarParejaAction).toHaveBeenCalledOnce();
    await act(async () => responder({ ok: true }));
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
  });

  it("ya enviado, no se puede cancelar: el formulario sigue hasta que llega la respuesta (RF-35 y RF-44)", async () => {
    let responder!: (resultado: { ok: true }) => void;
    vi.mocked(cambiarParejaAction).mockReturnValue(new Promise((resolver) => (responder = resolver)));
    const { user } = pintar();
    await user.click(abrir());
    await user.click(guardar());
    const cancelar = within(formulario()).getByRole("button", { name: "Cancelar" });

    await user.click(cancelar);

    expect(cancelar).toHaveAttribute("aria-disabled", "true");
    expect(within(formulario()).getByRole("status")).toHaveTextContent("Guardando la pareja…");
    await act(async () => responder({ ok: true }));
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
  });
});
