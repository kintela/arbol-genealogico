import { describe, expect, it, vi } from "vitest";
import { cambiarPareja } from "@/features/arbol/application/cambiar-pareja";
import type { ArbolRepository } from "@/features/arbol/application/ports/arbol-repository";
import type { Pareja } from "@/features/arbol/domain/pareja";
import { leerParejaId } from "@/features/arbol/domain/pareja-id";
import { createInMemoryArbolRepository, type Almacen } from "@/features/arbol/infrastructure/in-memory-arbol-repository";
import { idDe } from "../../../../utils/persona-id";
import { ARBOL, HOY, almacenDe, arbolDe } from "./datos";

const FAMILIA = arbolDe(["juan", "marta"]);
const GUARDADA: Pareja = {
  id: leerParejaId(idDe("jm"))!,
  personaAId: idDe("juan"),
  personaBId: idDe("marta"),
  tipo: "pareja",
  inicio: null,
  fin: null,
};
const CASADOS = { personaId: idDe("juan"), parejaId: GUARDADA.id, entrada: { tipo: "casados", inicio: "1890", fin: "" } };

function preparar(cambios: Partial<Almacen> = {}) {
  const almacen = almacenDe(FAMILIA, { parejas: [GUARDADA], ...cambios });
  const repo = createInMemoryArbolRepository(almacen);
  const guardar = vi.spyOn(repo, "guardar");
  const avisar = vi.fn();
  return { almacen, repo, guardar, avisar, cambiar: cambiarPareja({ repo, avisar }) };
}

describe("cambiarPareja", () => {
  it("guarda el tipo y las fechas, y conserva las dos personas (RF-20)", async () => {
    const { almacen, cambiar } = preparar();

    expect(await cambiar(ARBOL, CASADOS, HOY)).toEqual({ ok: true });
    expect(almacen.parejas).toEqual([{ ...GUARDADA, tipo: "casados", inicio: "1890" }]);
  });
});

const SEPARADOS = { ...CASADOS, entrada: { tipo: "separados", inicio: "", fin: "1900" } };

describe("cambiarPareja: cambios seguidos y parejas que ya no están", () => {
  it("de dos cambios queda el último, sin avisar del conflicto (RF-24)", async () => {
    const { almacen, cambiar, avisar } = preparar();

    expect(await cambiar(ARBOL, CASADOS, HOY)).toEqual({ ok: true });
    expect(await cambiar(ARBOL, SEPARADOS, HOY)).toEqual({ ok: true });

    expect(almacen.parejas).toEqual([{ ...GUARDADA, tipo: "separados", fin: "1900" }]);
    expect(avisar).not.toHaveBeenCalled();
  });

  it("una quitada no se vuelve a crear, y la que se creó después no cambia (RF-23 y RF-39)", async () => {
    const nueva: Pareja = { ...GUARDADA, id: leerParejaId(idDe("nueva"))! };
    const { almacen, cambiar, guardar } = preparar({ parejas: [nueva] });

    expect(await cambiar(ARBOL, CASADOS, HOY)).toEqual({ ok: false, motivo: "pareja_no_disponible" });
    expect(almacen.parejas).toEqual([nueva]);
    expect(guardar).not.toHaveBeenCalled();
  });
});

const MAL = { personaId: idDe("nadie"), parejaId: null, entrada: { tipo: "", inicio: "ayer", fin: "" } };

describe("cambiarPareja: orden de los rechazos (RF-26, RF-27, RF-33 y RF-41)", () => {
  it.each([
    ["sin_sesion", { sesion: false, rol: "lector" } as const],
    ["arbol_no_disponible", { id: idDe("otro") as unknown as Almacen["id"], rol: "lector" } as const],
    ["sin_permiso", { rol: "lector" } as const],
    ["ficha_no_disponible", {}],
  ])("%s va antes que las reglas de los datos, y no guarda", async (motivo, cambios) => {
    const { cambiar, guardar } = preparar(cambios);

    expect(await cambiar(ARBOL, MAL, HOY)).toEqual({ ok: false, motivo });
    expect(guardar).not.toHaveBeenCalled();
  });
});

/** Un repositorio cuyo guardado rechaza siempre; `antes` deja el árbol como lo habría dejado otra petición. */
function rechazando(rechazo: object, antes: (almacen: Almacen) => void = () => {}) {
  const preparado = preparar();
  const guardar = vi.fn(async () => {
    antes(preparado.almacen);
    return rechazo as never;
  });
  const repo: ArbolRepository = { ...preparado.repo, guardar };
  return { ...preparado, guardar, cambiar: cambiarPareja({ repo, avisar: preparado.avisar }) };
}

describe("cambiarPareja: rechazo al guardar (RF-32)", () => {
  it("si otra petición la quitó antes, dice que ya no existe, sin avisar", async () => {
    const { cambiar, guardar, avisar } = rechazando({ motivo: "pareja_no_disponible" }, (almacen) => {
      almacen.parejas = [];
    });

    expect(await cambiar(ARBOL, CASADOS, HOY)).toEqual({ ok: false, motivo: "pareja_no_disponible" });
    expect(avisar).not.toHaveBeenCalled();
    expect(guardar).toHaveBeenCalledTimes(1);
  });

  it("si Postgres no encuentra una pareja que sigue estando, lo dice así y avisa", async () => {
    const { cambiar, avisar } = rechazando({ motivo: "pareja_no_disponible" });

    expect(await cambiar(ARBOL, CASADOS, HOY)).toStrictEqual({ ok: false, motivo: "pareja_no_disponible" });
    expect(avisar).toHaveBeenCalledWith(expect.objectContaining({ message: "pareja_no_disponible" }));
  });

  it("si las dos capas no coinciden, da el motivo de Postgres, nombra a quien diga y avisa", async () => {
    const errores = { inicio: "tras_morir" };
    const { cambiar, avisar } = rechazando({ motivo: "datos_no_validos", errores, nombrada: idDe("marta") });

    expect(await cambiar(ARBOL, CASADOS, HOY)).toStrictEqual({
      ok: false,
      motivo: "datos_no_validos",
      errores,
      nombrados: { inicio: { nombre: "marta", apellidos: "" } },
    });
    expect(avisar).toHaveBeenCalledWith(expect.objectContaining({ code: "arbol.desacuerdo", message: "inicio.tras_morir" }));
  });
});
