// El alta de una pareja, desde la sección entera: el formulario y los avisos que sobreviven al repintado.
import { act, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ResultadoDeAlta } from "@/features/arbol/application/anadir-pareja";
import type { Denegado } from "@/features/arbol/application/aplicar";
import type { ParejaDeFicha } from "@/features/arbol/domain/parejas-de-ficha";
import { anadirParejaAction } from "@/features/arbol/presentation/actions";
import { Parejas } from "@/features/arbol/presentation/Parejas";
import { reportError } from "@/shared/observability/report";
import { trail } from "@/shared/observability/track";
import { idDe } from "../../../../utils/persona-id";
import { renderWithProviders } from "../../../../utils/render";
import { ARBOL, persona } from "../application/datos";

const navegacion = vi.hoisted(() => ({ bfcacheId: "visita" }));
vi.mock("next/navigation", () => ({ useRouter: () => navegacion }));
vi.mock("@/features/arbol/presentation/actions", () => ({ anadirParejaAction: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trail: vi.fn() }));
vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn() }));

const JUAN = { ...persona("juan"), nombre: "Juan", apellidos: "Robles Mar" };
const MARTA = { ...persona("marta"), nombre: "Marta", apellidos: "Gil Sanz" };
const EVA = { ...persona("eva"), nombre: "Eva", apellidos: "Mar Rey" };

type Props = Partial<ComponentProps<typeof Parejas>>;
const seccion = (cambios: Props = {}) => (
  <Parejas arbolId={ARBOL} persona={JUAN} parejas={[]} candidatos={[MARTA, EVA]} puedeEditar {...cambios} />
);
const pintar = (cambios?: Props) => renderWithProviders(seccion(cambios));

const quien = () => screen.getByRole("combobox", { name: "Persona" });
const tipo = () => screen.getByRole("combobox", { name: "Tipo de relación" });
const inicio = () => screen.getByRole("textbox", { name: "Fecha de inicio" });
const fin = () => screen.getByRole("textbox", { name: "Fecha de fin" });
const boton = () => screen.getByRole("button", { name: "Añadir pareja" });
const enviado = (vez = 0) => Object.fromEntries(vi.mocked(anadirParejaAction).mock.calls[vez]![2].entries());
const escrito = { elegidaId: idDe("marta"), tipo: "casados", inicio: "1890", fin: "" };

type Usuario = ReturnType<typeof pintar>["user"];

/** Elige a Marta, «casados», escribe el inicio y envía. */
async function anadirAMarta(user: Usuario) {
  await user.selectOptions(quien(), "Marta Gil Sanz");
  await user.selectOptions(tipo(), "casados");
  await user.type(inicio(), "1890");
  await user.click(boton());
}

function seConservaLoEscrito() {
  expect(quien()).toHaveValue(idDe("marta"));
  expect(tipo()).toHaveValue("casados");
  expect(inicio()).toHaveValue("1890");
}

const rechazar = (rechazo: Extract<ResultadoDeAlta, { ok: false }> | Denegado) =>
  vi.mocked(anadirParejaAction).mockResolvedValue(rechazo);

beforeEach(() => {
  navegacion.bfcacheId = "visita";
  vi.mocked(anadirParejaAction).mockResolvedValue({ ok: true });
});

describe("el formulario de pareja", () => {
  it("no trae nada elegido ni escrito (RF-8), y ofrece los cuatro tipos (RF-9)", () => {
    pintar();

    expect(quien()).toHaveDisplayValue("Elige una persona");
    expect(tipo()).toHaveDisplayValue("Elige un tipo");
    expect(inicio()).toHaveValue("");
    expect(fin()).toHaveValue("");
    const opciones = screen.getAllByRole("option").map((opcion) => opcion.textContent);
    expect(opciones).toEqual([
      "Elige una persona", "Marta Gil Sanz", "Eva Mar Rey",
      "Elige un tipo", "casados", "separados", "pareja de hecho", "pareja",
    ]);
  });

  it("antes de hidratar no puede enviar lo escrito en la dirección: el formulario es POST", () => {
    pintar();

    expect(boton().closest("form")).toHaveAttribute("method", "post");
  });

  it("si no hay a quién elegir, lo dice (RF-7)", () => {
    pintar({ candidatos: [] });

    expect(screen.getByText("No hay a quién elegir como pareja.")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("un Lector no tiene formulario ni se le dice a quién elegir (RF-25)", () => {
    pintar({ puedeEditar: false, candidatos: [] });

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByText("No hay a quién elegir como pareja.")).not.toBeInTheDocument();
  });
});

describe("añadir una pareja", () => {
  it("envía lo elegido y lo escrito, deja el rastro y queda vacío", async () => {
    const { user } = pintar();

    await anadirAMarta(user);

    expect(anadirParejaAction).toHaveBeenCalledExactlyOnceWith(ARBOL, idDe("juan"), expect.any(FormData));
    expect(enviado()).toEqual(escrito);
    expect(trail).toHaveBeenCalledWith("arbol", "Añadir pareja");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(quien()).toHaveValue("");
    expect(inicio()).toHaveValue("");
  });

  it("mientras guarda lo indica y no admite un segundo envío (RF-35)", async () => {
    let responder!: (resultado: { ok: true }) => void;
    vi.mocked(anadirParejaAction).mockReturnValue(new Promise((resolver) => (responder = resolver)));
    const { user } = pintar();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();

    await user.dblClick(boton());

    expect(screen.getByRole("status")).toHaveTextContent("Guardando la pareja…");
    expect(boton()).toHaveAttribute("aria-disabled", "true");
    expect(anadirParejaAction).toHaveBeenCalledOnce();
    await act(async () => responder({ ok: true }));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});

describe("rechazos de los campos", () => {
  it("cada motivo va junto a su campo, y lo escrito se conserva (RF-34 y RF-46)", async () => {
    rechazar({ ok: false, motivo: "datos_no_validos", errores: { persona: "sin_elegir", tipo: "no_admitido", fin: "anterior_al_inicio" } });
    const { user } = pintar();
    await user.type(inicio(), "1900");
    await user.type(fin(), "1899");

    await user.click(boton());

    expect(quien()).toHaveAccessibleDescription("Elige una persona.");
    expect(quien()).toBeInvalid();
    expect(tipo()).toHaveAccessibleDescription("Elige un tipo de relación.");
    expect(tipo()).toBeInvalid();
    expect(fin()).toHaveAccessibleDescription(/La fecha de fin no puede ser anterior a la de inicio\./);
    expect(inicio()).toBeValid();
    expect(screen.getAllByRole("alert")).toHaveLength(3);
    expect(inicio()).toHaveValue("1900");
    expect(fin()).toHaveValue("1899");
  });

  it.each([
    ["no_valida", "La fecha de inicio no es válida. Usa AAAA, AAAA-MM o AAAA-MM-DD."],
    ["futura", "La fecha de inicio no puede ser posterior a hoy."],
    ["antes_de_nacer", "La fecha de inicio no encaja: es anterior al nacimiento de Marta Gil Sanz."],
    ["tras_morir", "La fecha de inicio no encaja: es posterior a la defunción de Marta Gil Sanz."],
  ] as const)("de una fecha %s dice por qué (RF-16 y RF-18)", async (error, mensaje) => {
    rechazar({ ok: false, motivo: "datos_no_validos", errores: { inicio: error }, nombrados: { inicio: MARTA } });
    const { user } = pintar();

    await anadirAMarta(user);

    expect(inicio()).toHaveAccessibleDescription(expect.stringContaining(mensaje));
    seConservaLoEscrito();
  });

  it("de la de fin la llama «de fin»", async () => {
    rechazar({ ok: false, motivo: "datos_no_validos", errores: { fin: "futura" } });
    const { user } = pintar();

    await anadirAMarta(user);

    expect(fin()).toHaveAccessibleDescription(expect.stringContaining("La fecha de fin no puede ser posterior a hoy."));
  });

  it("al volver a enviar se quitan los de la vez anterior", async () => {
    vi.mocked(anadirParejaAction).mockResolvedValueOnce({ ok: false, motivo: "datos_no_validos", errores: { tipo: "no_admitido" } });
    const { user } = pintar();
    await user.click(boton());

    await anadirAMarta(user);

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("rechazos por la persona elegida", () => {
  it.each([
    ["uno_mismo", "No se puede añadir: nadie puede ser su propia pareja."],
    ["parentesco", "No se puede añadir: Juan Robles Mar y Marta Gil Sanz son ascendiente y descendiente."],
    ["no_coincidieron", "No se puede añadir: Juan Robles Mar y Marta Gil Sanz no coincidieron en vida."],
  ] as const)("%s va en el campo de persona y conserva lo escrito", async (motivo, mensaje) => {
    rechazar({ ok: false, motivo });
    const { user } = pintar();

    await anadirAMarta(user);

    expect(quien()).toHaveAccessibleDescription(mensaje);
    expect(screen.getByRole("alert")).toHaveTextContent(mensaje);
    seConservaLoEscrito();
  });

  it("si ya son pareja, lo avisa y el aviso sigue al repintar, con la pareja guardada a la vista (RF-11)", async () => {
    rechazar({ ok: false, motivo: "pareja_repetida" });
    const { user, rerender } = pintar();
    await anadirAMarta(user);
    const guardada = { persona: MARTA, pareja: { id: "p1", tipo: "separados", inicio: null, fin: null } } as unknown as ParejaDeFicha;

    rerender(seccion({ parejas: [guardada], candidatos: [EVA] }));

    expect(screen.getByRole("alert")).toHaveTextContent("Juan Robles Mar y Marta Gil Sanz ya son pareja.");
    expect(screen.getByRole("list", { name: "Parejas" })).toHaveTextContent("Marta Gil Sanzseparados");
  });

  it("si la elegida ya no está, la deja sin elegir, deja de ofrecerla y conserva el resto (RF-36)", async () => {
    rechazar({ ok: false, motivo: "persona_no_disponible" });
    const { user, rerender } = pintar();
    await anadirAMarta(user);
    expect(quien()).toHaveValue("");

    rerender(seccion({ candidatos: [EVA] }));

    expect(quien()).toHaveValue("");
    expect(screen.queryByRole("option", { name: "Marta Gil Sanz" })).not.toBeInTheDocument();
    expect(quien()).toHaveAccessibleDescription("Marta Gil Sanz ya no está disponible.");
    expect(tipo()).toHaveValue("casados");
    expect(inicio()).toHaveValue("1890");
  });

  it("aunque fuera la única que se ofrecía, el resto sigue en el formulario", async () => {
    rechazar({ ok: false, motivo: "persona_no_disponible" });
    const { user, rerender } = pintar({ candidatos: [MARTA] });
    await anadirAMarta(user);

    rerender(seccion({ candidatos: [] }));

    expect(screen.getByRole("alert")).toHaveTextContent("Marta Gil Sanz ya no está disponible.");
    expect(inicio()).toHaveValue("1890");
  });
});

describe("añadir sin acceso o sin ficha", () => {
  it("con la sesión cerrada avisa y conserva lo escrito (RF-41)", async () => {
    rechazar({ ok: false, motivo: "sin_sesion" });
    const { user } = pintar();

    await anadirAMarta(user);

    expect(screen.getByRole("alert")).toHaveTextContent("Tu sesión se ha cerrado y no se ha guardado nada.");
    seConservaLoEscrito();
  });

  it("si ha pasado a Lector, el aviso sigue al repintar sin formulario (RF-26 y RF-34)", async () => {
    rechazar({ ok: false, motivo: "sin_permiso" });
    const { user, rerender } = pintar();
    await anadirAMarta(user);

    rerender(seccion({ puedeEditar: false }));

    expect(screen.getByRole("alert")).toHaveTextContent("Tu rol en este árbol solo permite consultar.");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it.each([
    ["arbol_no_disponible", "Este árbol no está disponible."],
    ["ficha_no_disponible", "Esta ficha ya no está disponible."],
  ] as const)("con %s solo queda ese aviso", async (motivo, mensaje) => {
    rechazar({ ok: false, motivo });
    const { user } = pintar();

    await anadirAMarta(user);

    expect(screen.getByRole("alert")).toHaveTextContent(mensaje);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("sin conexión lo dice, conserva lo escrito y permite reintentar (RF-44)", async () => {
    const fallo = new TypeError("Failed to fetch");
    vi.mocked(anadirParejaAction).mockRejectedValueOnce(fallo);
    const { user } = pintar();

    await anadirAMarta(user);

    expect(screen.getByRole("alert")).toHaveTextContent("No se ha podido confirmar el guardado. Comprueba tu conexión.");
    expect(reportError).toHaveBeenCalledWith(fallo, { feature: "arbol" });
    seConservaLoEscrito();
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(enviado(1)).toEqual(escrito);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("una visita nueva a la ficha empieza sin los avisos de la anterior", async () => {
    rechazar({ ok: false, motivo: "pareja_repetida" });
    const { user, rerender } = pintar();
    await anadirAMarta(user);
    navegacion.bfcacheId = "otra";

    rerender(seccion());

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(quien()).toHaveValue("");
  });
});
