import { describe, expect, it, vi } from "vitest";
import { anadirPareja } from "@/features/arbol/application/anadir-pareja";
import type { ArbolRepository } from "@/features/arbol/application/ports/arbol-repository";
import { quitarPareja } from "@/features/arbol/application/quitar-pareja";
import type { Pareja } from "@/features/arbol/domain/pareja";
import { leerParejaId } from "@/features/arbol/domain/pareja-id";
import { createInMemoryArbolRepository, type Almacen } from "@/features/arbol/infrastructure/in-memory-arbol-repository";
import { idDe } from "../../../../utils/persona-id";
import { ARBOL, HOY, almacenDe, arbolDe } from "./datos";

const pareja = (id: string, una: string, otra: string): Pareja => ({
  id: leerParejaId(idDe(id))!,
  personaAId: idDe(una),
  personaBId: idDe(otra),
  tipo: "casados",
  inicio: null,
  fin: null,
});
const CON_MARTA = pareja("jm", "juan", "marta");
const CON_EVA = pareja("je", "juan", "eva");
const FAMILIA = arbolDe(
  ["juan", "marta", "eva", "luisa"],
  { hijoId: idDe("luisa"), progenitorId: idDe("juan") },
  { hijoId: idDe("luisa"), progenitorId: idDe("marta") },
);
const A_MARTA = { personaId: idDe("juan"), parejaId: CON_MARTA.id, otraId: idDe("marta") };

function preparar(cambios: Partial<Almacen> = {}) {
  const almacen = almacenDe(FAMILIA, { parejas: [CON_MARTA, CON_EVA], ...cambios });
  const repo = createInMemoryArbolRepository(almacen);
  const guardar = vi.spyOn(repo, "guardar");
  const avisar = vi.fn();
  return { almacen, repo, guardar, avisar, quitar: quitarPareja({ repo, avisar }) };
}

describe("quitarPareja", () => {
  it("borra solo ese vínculo: quedan las personas, los progenitores y las demás parejas (RF-21)", async () => {
    const { almacen, quitar } = preparar();

    expect(await quitar(ARBOL, A_MARTA)).toStrictEqual({ ok: true });

    expect(almacen.parejas).toEqual([CON_EVA]);
    expect(almacen.arbol).toBe(FAMILIA);
  });
});

describe("quitarPareja: lo que otro ha hecho mientras", () => {
  it("si ya la quitaron, no da error ni guarda nada (RF-22)", async () => {
    const { almacen, quitar, guardar } = preparar({ parejas: [CON_EVA] });

    expect(await quitar(ARBOL, A_MARTA)).toStrictEqual({ ok: true });

    expect(almacen.parejas).toEqual([CON_EVA]);
    expect(guardar).not.toHaveBeenCalled();
  });

  it("si la quitaron y la crearon de nuevo, avisa y la nueva sigue (RF-39)", async () => {
    const nueva = pareja("nueva", "juan", "marta");
    const { almacen, quitar, guardar } = preparar({ parejas: [nueva] });

    expect(await quitar(ARBOL, A_MARTA)).toStrictEqual({ ok: false, motivo: "pareja_no_disponible" });

    expect(almacen.parejas).toEqual([nueva]);
    expect(guardar).not.toHaveBeenCalled();
  });

  it("quitada, se puede volver a añadir desde la otra ficha, y es una pareja nueva (RF-21)", async () => {
    const { almacen, repo, quitar, avisar } = preparar({ parejas: [CON_MARTA] });
    await quitar(ARBOL, A_MARTA);
    const pedido = { personaId: idDe("marta"), elegidaId: idDe("juan"), entrada: { tipo: "pareja", inicio: "", fin: "" } };

    expect(await anadirPareja({ repo, avisar })(ARBOL, pedido, HOY)).toEqual({ ok: true });

    expect(almacen.parejas).toMatchObject([{ personaAId: idDe("marta"), personaBId: idDe("juan"), tipo: "pareja" }]);
    expect(almacen.parejas![0]!.id).not.toBe(CON_MARTA.id);
  });
});

describe("quitarPareja: orden de los rechazos (RF-26, RF-27, RF-36 y RF-41)", () => {
  const DE_NADIE = { ...A_MARTA, personaId: idDe("nadie") };

  it.each([
    ["sin_sesion", { sesion: false, rol: "lector" } as const],
    ["arbol_no_disponible", { id: idDe("otro") as unknown as Almacen["id"], rol: "lector" } as const],
    ["sin_permiso", { rol: "lector" } as const],
    ["ficha_no_disponible", {}],
  ])("%s, sin guardar nada", async (motivo, cambios) => {
    const { quitar, guardar } = preparar(cambios);

    expect(await quitar(ARBOL, DE_NADIE)).toStrictEqual({ ok: false, motivo });
    expect(guardar).not.toHaveBeenCalled();
  });
});

/** Un repositorio cuyo guardado rechaza siempre; `antes` deja el árbol como lo habría dejado otra petición. */
function rechazando(motivo: string, antes: (almacen: Almacen) => void = () => {}) {
  const preparado = preparar();
  const guardar = vi.fn(async () => {
    antes(preparado.almacen);
    return { motivo } as never;
  });
  const repo: ArbolRepository = { ...preparado.repo, guardar };
  return { ...preparado, guardar, quitar: quitarPareja({ repo, avisar: preparado.avisar }) };
}

describe("quitarPareja: rechazo al guardar (RF-32)", () => {
  it("si otra petición la quitó antes, no hay error ni aviso, y no repite el guardado (RF-22)", async () => {
    const { quitar, guardar, avisar } = rechazando("pareja_no_disponible", (almacen) => {
      almacen.parejas = [CON_EVA];
    });

    expect(await quitar(ARBOL, A_MARTA)).toStrictEqual({ ok: true });
    expect(avisar).not.toHaveBeenCalled();
    expect(guardar).toHaveBeenCalledTimes(1);
  });

  it("si en ese momento pasa a Lector, RLS no encuentra la fila: se dice que no tiene permiso (RF-26)", async () => {
    const { quitar, avisar } = rechazando("pareja_no_disponible", (almacen) => {
      almacen.rol = "lector";
    });

    expect(await quitar(ARBOL, A_MARTA)).toStrictEqual({ ok: false, motivo: "sin_permiso" });
    expect(avisar).not.toHaveBeenCalled();
  });

  it.each(["pareja_no_disponible", "sin_permiso"])("si sigue pudiendo quitarla y el almacén dice %s, avisa", async (motivo) => {
    const { quitar, avisar } = rechazando(motivo);

    expect(await quitar(ARBOL, A_MARTA)).toStrictEqual({ ok: false, motivo });
    expect(avisar).toHaveBeenCalledWith(expect.objectContaining({ message: motivo }));
  });
});
