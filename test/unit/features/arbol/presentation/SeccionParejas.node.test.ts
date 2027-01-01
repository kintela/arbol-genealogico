import { io } from "next/cache";
import { redirect } from "next/navigation";
import { describe, expect, it, vi } from "vitest";
import { verParejas } from "@/features/arbol/composition";
import { ArbolNoDisponible } from "@/features/arbol/presentation/ArbolNoDisponible";
import { FichaNoDisponible } from "@/features/arbol/presentation/FichaNoDisponible";
import { Parejas } from "@/features/arbol/presentation/Parejas";
import { SeccionParejas } from "@/features/arbol/presentation/SeccionParejas";
import { idDe } from "../../../../utils/persona-id";
import { ARBOL, persona } from "../application/datos";

vi.mock("next/navigation", () => ({ redirect: vi.fn(() => { throw new Error("redireccion"); }) }));
vi.mock("next/cache", () => ({ io: vi.fn() }));
vi.mock("@/features/arbol/composition", () => ({ verParejas: vi.fn() }));
vi.mock("@/features/arbol/presentation/Parejas", () => ({ Parejas: vi.fn() }));

const abrir = () => SeccionParejas({ arbolId: ARBOL, id: idDe("ana") });

describe("SeccionParejas", () => {
  it.each([
    ["editor", true],
    ["lector", false],
  ] as const)("lee las parejas de la ficha, dentro de la petición, y las pinta para un %s (RF-25)", async (rol, puedeEditar) => {
    const ficha = { persona: persona("ana"), parejas: [], candidatos: [persona("eva")] };
    vi.mocked(verParejas).mockResolvedValue({ ok: true, rol, ficha });

    const seccion = await abrir();

    expect(io).toHaveBeenCalledBefore(vi.mocked(verParejas));
    expect(verParejas).toHaveBeenCalledWith(ARBOL, idDe("ana"));
    expect(seccion.type).toBe(Parejas);
    expect(seccion.props).toEqual({ arbolId: ARBOL, ...ficha, puedeEditar });
  });
});

describe("SeccionParejas sin lo que enseñar", () => {
  it("sin sesión manda a entrar, para volver a la misma ficha (RF-41)", async () => {
    vi.mocked(verParejas).mockResolvedValue({ ok: false, motivo: "sin_sesion" });

    await expect(abrir()).rejects.toThrow("redireccion");

    const pantalla = `/arboles/${ARBOL}/personas/${idDe("ana")}`;
    expect(redirect).toHaveBeenCalledWith(`/entrar?volver=${encodeURIComponent(pantalla)}`);
  });

  it("un árbol que ya no está disponible se dice, sin parejas (RF-27)", async () => {
    vi.mocked(verParejas).mockResolvedValue({ ok: false, motivo: "arbol_no_disponible" });

    expect((await abrir()).type).toBe(ArbolNoDisponible);
  });

  it("una ficha que ya no está se dice, en vez de decir que no tiene", async () => {
    vi.mocked(verParejas).mockResolvedValue({ ok: true, rol: "editor", ficha: null });

    const seccion = await abrir();

    expect(seccion.type).toBe(FichaNoDisponible);
    expect(seccion.props).toEqual({ arbolId: ARBOL });
  });
});
