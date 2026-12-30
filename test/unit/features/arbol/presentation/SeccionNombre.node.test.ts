import { redirect } from "next/navigation";
import { describe, expect, it, vi } from "vitest";
import { listarPersonas } from "@/features/arbol/composition";
import { ArbolNoDisponible } from "@/features/arbol/presentation/ArbolNoDisponible";
import { FormularioArbol } from "@/features/arbol/presentation/FormularioArbol";
import { SeccionNombre } from "@/features/arbol/presentation/SeccionNombre";
import { SoloConsulta } from "@/features/arbol/presentation/SoloConsulta";
import { ARBOL } from "../application/datos";

vi.mock("next/navigation", () => ({ redirect: vi.fn(() => { throw new Error("redireccion"); }) }));
vi.mock("next/cache", () => ({ io: vi.fn() }));
vi.mock("@/features/arbol/composition", () => ({ listarPersonas: vi.fn() }));
vi.mock("@/features/arbol/presentation/FormularioArbol", () => ({ FormularioArbol: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trail: vi.fn() }));

const abrir = () => SeccionNombre({ arbolId: ARBOL });
const conRol = (rol: "propietario" | "editor" | "lector") =>
  vi.mocked(listarPersonas).mockResolvedValue({ ok: true, nombre: "Familia Robles", rol, personas: [] });

describe("SeccionNombre (RF-38, RF-39)", () => {
  it("al Propietario le da el formulario con el nombre actual", async () => {
    conRol("propietario");

    const seccion = await abrir();

    expect(seccion.type).toBe(FormularioArbol);
    expect(seccion.props).toEqual({ arbol: { id: ARBOL, nombre: "Familia Robles" } });
  });

  it.each(["editor", "lector"] as const)("a un %s le dice quién puede, sin formulario", async (rol) => {
    conRol(rol);

    const seccion = await abrir();

    expect(seccion.type).toBe(SoloConsulta);
    expect(seccion.props).toEqual({ arbolId: ARBOL, mensaje: "Solo el Propietario puede cambiar el nombre del árbol." });
  });

  it("un árbol ajeno no está disponible (RF-26)", async () => {
    vi.mocked(listarPersonas).mockResolvedValue({ ok: false, motivo: "arbol_no_disponible" });

    expect((await abrir()).type).toBe(ArbolNoDisponible);
  });

  it("sin sesión manda a entrar, para volver a la misma pantalla (RF-11)", async () => {
    vi.mocked(listarPersonas).mockResolvedValue({ ok: false, motivo: "sin_sesion" });

    await expect(abrir()).rejects.toThrow("redireccion");

    const pantalla = `/arboles/${ARBOL}/nombre`;
    expect(redirect).toHaveBeenCalledWith(`/entrar?volver=${encodeURIComponent(pantalla)}`);
  });
});
