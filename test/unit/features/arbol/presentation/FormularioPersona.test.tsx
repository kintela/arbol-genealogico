import { act, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { crearPersonaAction, editarPersonaAction } from "@/features/arbol/presentation/actions";
import { FormularioPersona } from "@/features/arbol/presentation/FormularioPersona";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import type { PersonaId } from "@/features/arbol/domain/persona-id";
import { reportError } from "@/shared/observability/report";
import { trail } from "@/shared/observability/track";
import { renderWithProviders } from "../../../../utils/render";
import { idDe } from "../../../../utils/persona-id";
import { ARBOL } from "../application/datos";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/features/arbol/presentation/actions", () => ({ crearPersonaAction: vi.fn(), editarPersonaAction: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trail: vi.fn() }));

vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn() }));

const campo = (nombre: string) => screen.getByRole("textbox", { name: nombre });
const guardar = () => screen.getByRole("button", { name: "Guardar ficha" });
const enviado = (datos: FormData) => Object.fromEntries(datos.entries());

const EVA = { id: idDe("eva"), nombre: "Eva", apellidos: "Mar", nacimiento: "1867-03" as FechaParcial, defuncion: null };

const VINCULO = {
  progenitor: { nombre: "Luis", apellidos: "Robles Mar" },
  hijo: { nombre: "Ana", apellidos: "Robles Vega" },
};
const NO_ENCAJA = "La fecha de nacimiento no encaja: Luis Robles Mar tiene que ser al menos 12 años mayor que Ana Robles Vega.";

describe("FormularioPersona", () => {
  beforeEach(() => {
    vi.mocked(crearPersonaAction).mockResolvedValue({ ok: true, id: idDe("ana"), primera: false });
    vi.mocked(editarPersonaAction).mockResolvedValue({ ok: true });
  });

  it("crea la ficha con lo escrito y abre la ficha nueva", async () => {
    const { user } = renderWithProviders(<FormularioPersona arbolId={ARBOL} />);
    expect(screen.getByRole("heading", { level: 1, name: "Nueva ficha" })).toBeInTheDocument();
    await user.type(campo("Nombre"), "Ana");
    await user.type(campo("Apellidos"), "Robles Vega");
    await user.type(campo("Fecha de nacimiento"), "1867");
    await user.type(campo("Fecha de defunción"), "1940-03");
    await user.click(guardar());

    expect(crearPersonaAction).toHaveBeenCalledOnce();
    expect(enviado(vi.mocked(crearPersonaAction).mock.calls[0]![1])).toEqual({
      nombre: "Ana",
      apellidos: "Robles Vega",
      nacimiento: "1867",
      defuncion: "1940-03",
    });
    expect(trail).toHaveBeenCalledWith("arbol", "Guardar ficha");
    expect(push).toHaveBeenCalledWith(`/arboles/${ARBOL}/personas/${idDe("ana")}`);
  });

  it("antes de hidratar no puede enviar los datos en la dirección: el formulario es POST", () => {
    renderWithProviders(<FormularioPersona arbolId={ARBOL} />);

    expect(guardar().closest("form")).toHaveAttribute("method", "post");
  });

  it("al editar carga los datos, guarda sobre esa ficha y la abre", async () => {
    const { user } = renderWithProviders(<FormularioPersona arbolId={ARBOL} persona={EVA} />);
    expect(screen.getByRole("heading", { level: 1, name: "Editar ficha" })).toBeInTheDocument();
    expect(campo("Nombre")).toHaveValue("Eva");
    expect(campo("Apellidos")).toHaveValue("Mar");
    expect(campo("Fecha de nacimiento")).toHaveValue("1867-03");
    expect(campo("Fecha de defunción")).toHaveValue("");
    await user.clear(campo("Nombre"));
    await user.type(campo("Nombre"), "Evita");
    await user.click(guardar());

    expect(crearPersonaAction).not.toHaveBeenCalled();
    expect(editarPersonaAction).toHaveBeenCalledWith(ARBOL, idDe("eva"), expect.any(FormData));
    expect(enviado(vi.mocked(editarPersonaAction).mock.calls[0]![2])).toMatchObject({ nombre: "Evita", nacimiento: "1867-03" });
    expect(push).toHaveBeenCalledWith(`/arboles/${ARBOL}/personas/${idDe("eva")}`);
    expect(campo("Nombre")).toHaveValue("Evita");
  });

  it("muestra a la vez los tres errores, cada uno unido a su campo, y conserva lo escrito", async () => {
    vi.mocked(crearPersonaAction).mockResolvedValue({
      ok: false,
      motivo: "datos_no_validos",
      errores: { nombre: "obligatorio", nacimiento: "no_valida", defuncion: "futura" },
    });
    const { user } = renderWithProviders(<FormularioPersona arbolId={ARBOL} />);
    expect(campo("Nombre")).toBeRequired();
    expect(campo("Nombre")).not.toHaveAttribute("required");
    expect(campo("Fecha de nacimiento")).toHaveAccessibleDescription("Formato: AAAA, AAAA-MM o AAAA-MM-DD.");
    await user.type(campo("Fecha de nacimiento"), "marzo 1867");
    await user.type(campo("Fecha de defunción"), "2999{Enter}");

    expect(screen.getAllByRole("alert").map((aviso) => aviso.textContent)).toEqual([
      "El nombre es obligatorio.",
      "La fecha de nacimiento no es válida. Usa AAAA, AAAA-MM o AAAA-MM-DD.",
      "La fecha de defunción no puede ser posterior a hoy.",
    ]);
    expect(campo("Nombre")).toBeInvalid();
    expect(campo("Nombre")).toHaveAccessibleDescription("El nombre es obligatorio.");
    expect(campo("Fecha de nacimiento")).toBeInvalid();
    expect(campo("Fecha de nacimiento")).toHaveAccessibleDescription(/no es válida/);
    expect(campo("Fecha de defunción")).toHaveAccessibleDescription(/posterior a hoy/);
    expect(campo("Apellidos")).toBeValid();
    expect(campo("Fecha de nacimiento")).toHaveValue("marzo 1867");
    expect(campo("Fecha de defunción")).toHaveValue("2999");
    expect(push).not.toHaveBeenCalled();
  });

  it("muestra en el campo de nacimiento el rechazo por los 12 años y conserva lo escrito", async () => {
    vi.mocked(editarPersonaAction).mockResolvedValue({ ok: false, motivo: "datos_no_validos", errores: {}, vinculo: VINCULO });
    const { user } = renderWithProviders(<FormularioPersona arbolId={ARBOL} persona={EVA} />);
    await user.clear(campo("Fecha de nacimiento"));
    await user.type(campo("Fecha de nacimiento"), "1900");
    await user.click(guardar());

    expect(campo("Fecha de nacimiento")).toBeInvalid();
    expect(campo("Fecha de nacimiento")).toHaveAccessibleDescription(`Formato: AAAA, AAAA-MM o AAAA-MM-DD. ${NO_ENCAJA}`);
    expect(screen.getByRole("alert")).toHaveTextContent(NO_ENCAJA);
    expect(campo("Fecha de nacimiento")).toHaveValue("1900");
    expect(push).not.toHaveBeenCalled();
  });

  it("muestra el rechazo por los 12 años junto al error del nombre", async () => {
    vi.mocked(editarPersonaAction).mockResolvedValue({
      ok: false,
      motivo: "datos_no_validos",
      errores: { nombre: "obligatorio" },
      vinculo: VINCULO,
    });
    const { user } = renderWithProviders(<FormularioPersona arbolId={ARBOL} persona={EVA} />);
    await user.click(guardar());

    expect(screen.getAllByRole("alert").map((aviso) => aviso.textContent)).toEqual(["El nombre es obligatorio.", NO_ENCAJA]);
    expect(campo("Nombre")).toHaveAccessibleDescription("El nombre es obligatorio.");
  });

  it("al volver a enviar, desaparece el rechazo por los 12 años", async () => {
    let responder!: (resultado: { ok: true }) => void;
    vi.mocked(editarPersonaAction)
      .mockResolvedValueOnce({ ok: false, motivo: "datos_no_validos", errores: {}, vinculo: VINCULO })
      .mockReturnValueOnce(new Promise((resolver) => (responder = resolver)));
    const { user } = renderWithProviders(<FormularioPersona arbolId={ARBOL} persona={EVA} />);
    await user.click(guardar());
    expect(campo("Fecha de nacimiento")).toBeInvalid();
    await user.click(guardar());

    expect(campo("Fecha de nacimiento")).toBeValid();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await act(async () => responder({ ok: true }));
  });

  it("con el árbol lleno informa del límite y conserva lo escrito", async () => {
    vi.mocked(crearPersonaAction).mockResolvedValue({ ok: false, motivo: "limite_de_fichas" });
    const { user } = renderWithProviders(<FormularioPersona arbolId={ARBOL} />);
    await user.type(campo("Nombre"), "Ana");
    await user.click(guardar());

    expect(screen.getByRole("alert")).toHaveTextContent("El árbol ya tiene 500 fichas, que es el límite.");
    expect(campo("Nombre")).toHaveValue("Ana");
    expect(push).not.toHaveBeenCalled();
  });

  it("si la ficha editada ya no existe, lo dice y ofrece volver a la lista", async () => {
    vi.mocked(editarPersonaAction).mockResolvedValue({ ok: false, motivo: "ficha_no_disponible" });
    const { user } = renderWithProviders(<FormularioPersona arbolId={ARBOL} persona={EVA} />);
    await user.click(guardar());

    expect(screen.getByRole("alert")).toHaveTextContent("Esta ficha ya no está disponible.");
    expect(screen.getByRole("link", { name: "Volver a la lista" })).toHaveAttribute("href", `/arboles/${ARBOL}`);
    expect(screen.queryByRole("button", { name: "Guardar ficha" })).not.toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("si no hay conexión reporta el fallo, conserva lo escrito y permite reintentar", async () => {
    const fallo = new TypeError("Failed to fetch");
    vi.mocked(crearPersonaAction).mockRejectedValueOnce(fallo);
    const { user } = renderWithProviders(<FormularioPersona arbolId={ARBOL} />);
    await user.type(campo("Nombre"), "Ana");
    await user.click(guardar());

    expect(screen.getByRole("alert")).toHaveTextContent("No se ha podido confirmar el guardado.");
    expect(reportError).toHaveBeenCalledWith(fallo, { feature: "arbol" });
    expect(campo("Nombre")).toHaveValue("Ana");
    await user.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(crearPersonaAction).toHaveBeenCalledTimes(2);
    expect(push).toHaveBeenCalledWith(`/arboles/${ARBOL}/personas/${idDe("ana")}`);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("mientras guarda, lo indica", async () => {
    let responder!: (resultado: { ok: true; id: PersonaId; primera: boolean }) => void;
    vi.mocked(crearPersonaAction).mockReturnValue(new Promise((resolver) => (responder = resolver)));
    const { user } = renderWithProviders(<FormularioPersona arbolId={ARBOL} />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    await user.click(guardar());

    expect(screen.getByRole("status")).toHaveTextContent("Guardando la ficha…");
    expect(guardar()).toHaveAttribute("aria-disabled", "true");
    await act(async () => responder({ ok: true, id: idDe("ana"), primera: false }));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    expect(guardar()).toHaveAttribute("aria-disabled", "false");
  });

  it("una doble pulsación hace un solo envío", async () => {
    vi.mocked(crearPersonaAction).mockReturnValue(new Promise(() => {}));
    const { user } = renderWithProviders(<FormularioPersona arbolId={ARBOL} />);
    await user.type(campo("Nombre"), "Ana");
    await user.dblClick(guardar());

    expect(crearPersonaAction).toHaveBeenCalledOnce();
    expect(trail).toHaveBeenCalledOnce();
  });

  it("tras crear deja el formulario vacío antes de abrir la ficha", async () => {
    const alNavegar: string[] = [];
    push.mockImplementation(() => alNavegar.push((campo("Nombre") as HTMLInputElement).value));
    const { user } = renderWithProviders(<FormularioPersona arbolId={ARBOL} />);
    await user.type(campo("Nombre"), "Ana");
    await user.click(guardar());

    expect(alNavegar).toEqual([""]);
    expect(campo("Nombre")).toHaveValue("");
  });

  it("al guardar de nuevo, desaparecen los errores y el rechazo anteriores", async () => {
    vi.mocked(crearPersonaAction)
      .mockResolvedValueOnce({ ok: false, motivo: "datos_no_validos", errores: { nombre: "obligatorio" } })
      .mockResolvedValueOnce({ ok: false, motivo: "limite_de_fichas" });
    const { user } = renderWithProviders(<FormularioPersona arbolId={ARBOL} />);
    await user.click(guardar());
    await user.click(guardar());
    expect(campo("Nombre")).toBeValid();
    expect(screen.getByRole("alert")).toHaveTextContent("es el límite");
    await user.click(guardar());

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("guardar una ficha sin acceso", () => {
  beforeEach(() => push.mockClear());

  it("con la sesión cerrada avisa, conserva lo escrito y al volver a guardar se guarda (RF-48)", async () => {
    vi.mocked(editarPersonaAction).mockResolvedValueOnce({ ok: false, motivo: "sin_sesion" }).mockResolvedValue({ ok: true });
    const { user } = renderWithProviders(<FormularioPersona arbolId={ARBOL} persona={EVA} />);
    await user.clear(campo("Nombre"));
    await user.type(campo("Nombre"), "Joan");
    await user.click(guardar());

    expect(screen.getByRole("alert")).toHaveTextContent("Tu sesión se ha cerrado y no se ha guardado nada.");
    expect(screen.getByRole("link", { name: "Iniciar sesión en otra pestaña" })).toHaveAttribute("href", "/entrar");
    expect(campo("Nombre")).toHaveValue("Joan");
    expect(push).not.toHaveBeenCalled();
    await user.click(guardar());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(push).toHaveBeenCalledWith(`/arboles/${ARBOL}/personas/${EVA.id}`);
  });

  it("si el árbol ya no es suyo, lo dice en lugar del formulario (RF-27)", async () => {
    vi.mocked(crearPersonaAction).mockResolvedValue({ ok: false, motivo: "arbol_no_disponible" });
    const { user } = renderWithProviders(<FormularioPersona arbolId={ARBOL} />);
    await user.click(guardar());

    expect(screen.getByRole("alert")).toHaveTextContent("Este árbol no está disponible.");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("si su rol solo permite consultar, lo dice (RF-24)", async () => {
    vi.mocked(crearPersonaAction).mockResolvedValue({ ok: false, motivo: "sin_permiso" });
    const { user } = renderWithProviders(<FormularioPersona arbolId={ARBOL} />);
    await user.click(guardar());

    expect(screen.getByRole("alert")).toHaveTextContent("Tu rol en este árbol solo permite consultar.");
  });
});

describe("las fechas que no encajan con las parejas (004: RF-19, RF-38 y RF-45)", () => {
  it("muestra cada mensaje en su campo, con el nombre de esa pareja, y conserva lo escrito", async () => {
    vi.mocked(editarPersonaAction).mockResolvedValue({
      ok: false,
      motivo: "datos_no_validos",
      errores: { nacimiento: "tras_inicio", defuncion: "antes_del_fin" },
      nombrados: { nacimiento: { nombre: "Marta", apellidos: "Gil Sanz" }, defuncion: { nombre: "Eva", apellidos: "Mar Rey" } },
    });
    const { user } = renderWithProviders(<FormularioPersona arbolId={ARBOL} persona={EVA} />);
    await user.clear(campo("Fecha de nacimiento"));
    await user.type(campo("Fecha de nacimiento"), "1891");
    await user.click(guardar());

    const formato = "Formato: AAAA, AAAA-MM o AAAA-MM-DD.";
    expect(campo("Fecha de nacimiento")).toHaveAccessibleDescription(
      `${formato} La fecha de nacimiento no encaja: es posterior al inicio de la relación con Marta Gil Sanz.`,
    );
    expect(campo("Fecha de defunción")).toHaveAccessibleDescription(
      `${formato} La fecha de defunción no encaja: es anterior al fin de la relación con Eva Mar Rey.`,
    );
    expect(campo("Fecha de nacimiento")).toBeInvalid();
    expect(campo("Fecha de nacimiento")).toHaveValue("1891");
    expect(push).not.toHaveBeenCalled();
  });
});
