import { describe, expect, it, vi } from "vitest";
import { anadirPareja } from "@/features/arbol/application/anadir-pareja";
import type { ArbolRepository } from "@/features/arbol/application/ports/arbol-repository";
import type { Pareja } from "@/features/arbol/domain/pareja";
import { createInMemoryArbolRepository, type Almacen } from "@/features/arbol/infrastructure/in-memory-arbol-repository";
import { idDe } from "../../../../utils/persona-id";
import { ARBOL, HOY, almacenDe, arbolDe } from "./datos";

const FAMILIA = arbolDe(["juan", "marta", "eva"]);
const ENTRADA = { tipo: "casados", inicio: "1890", fin: "" };
const CON_MARTA = { personaId: idDe("juan"), elegidaId: idDe("marta"), entrada: ENTRADA };

function preparar(cambios: Partial<Almacen> = {}) {
  const almacen = almacenDe(FAMILIA, cambios);
  const repo = createInMemoryArbolRepository(almacen);
  const guardar = vi.spyOn(repo, "guardar");
  const avisar = vi.fn();
  return { almacen, repo, guardar, avisar, anadir: anadirPareja({ repo, avisar }) };
}

describe("anadirPareja", () => {
  it("guarda la pareja, con su id (RF-5)", async () => {
    const { almacen, anadir } = preparar();

    expect(await anadir(ARBOL, CON_MARTA, HOY)).toEqual({ ok: true });
    expect(almacen.parejas).toEqual([
      { id: expect.any(String), personaAId: idDe("juan"), personaBId: idDe("marta"), tipo: "casados", inicio: "1890", fin: null },
    ]);
  });
});

describe("anadirPareja: dos peticiones a la vez (RF-32)", () => {
  it("acepta una; la otra recibe que ya son pareja", async () => {
    const { almacen, anadir } = preparar();

    const resultados = await Promise.all([
      anadir(ARBOL, CON_MARTA, HOY),
      anadir(ARBOL, { ...CON_MARTA, personaId: idDe("marta"), elegidaId: idDe("juan") }, HOY),
    ]);

    expect(resultados).toEqual([{ ok: true }, { ok: false, motivo: "pareja_repetida" }]);
    expect(almacen.parejas).toHaveLength(1);
  });
});

const MAL = { personaId: idDe("nadie"), elegidaId: undefined, entrada: { tipo: "", inicio: "ayer", fin: "" } };

describe("anadirPareja: orden de los rechazos (RF-26, RF-27, RF-33 y RF-41)", () => {
  it.each([
    ["sin_sesion", { sesion: false, rol: "lector" } as const],
    ["arbol_no_disponible", { id: idDe("otro") as unknown as Almacen["id"], rol: "lector" } as const],
    ["sin_permiso", { rol: "lector" } as const],
    ["ficha_no_disponible", {}],
  ])("%s va antes que las reglas de los datos, y no guarda", async (motivo, cambios) => {
    const { anadir, guardar } = preparar(cambios);

    expect(await anadir(ARBOL, MAL, HOY)).toEqual({ ok: false, motivo });
    expect(guardar).not.toHaveBeenCalled();
  });

  it("si la que falta es la persona elegida, se distingue (RF-36)", async () => {
    const { anadir } = preparar();

    expect(await anadir(ARBOL, { ...CON_MARTA, elegidaId: idDe("nadie") }, HOY)).toEqual({
      ok: false,
      motivo: "persona_no_disponible",
    });
  });

  it("los errores de los campos llegan con a quién nombran", async () => {
    const { almacen, anadir } = preparar();
    almacen.arbol = { ...FAMILIA, personas: FAMILIA.personas.map((p) => ({ ...p, nacimiento: p.nombre === "marta" ? HOY : null })) };

    expect(await anadir(ARBOL, CON_MARTA, HOY)).toEqual({
      ok: false,
      motivo: "datos_no_validos",
      errores: { inicio: "antes_de_nacer" },
      nombrados: { inicio: { nombre: "marta", apellidos: "" } },
    });
  });
});

const YA_PAREJA: Pareja = {
  id: idDe("jm") as unknown as Pareja["id"],
  personaAId: idDe("juan"),
  personaBId: idDe("marta"),
  tipo: "pareja",
  inicio: null,
  fin: null,
};

/** Un repositorio cuyo guardado rechaza siempre; `antes` deja el árbol como lo habría dejado otra petición. */
function rechazando(rechazo: object, antes: (almacen: Almacen) => void = () => {}) {
  const preparado = preparar();
  const guardar = vi.fn(async () => {
    antes(preparado.almacen);
    return rechazo as never;
  });
  const repo: ArbolRepository = { ...preparado.repo, guardar };
  return { ...preparado, guardar, anadir: anadirPareja({ repo, avisar: preparado.avisar }) };
}

describe("anadirPareja: rechazo al guardar (RF-32)", () => {
  it("si otra petición se adelantó, da su motivo sin avisar ni repetir el guardado", async () => {
    const { anadir, guardar, avisar } = rechazando({ motivo: "pareja_repetida" }, (almacen) => {
      almacen.parejas = [YA_PAREJA];
    });

    expect(await anadir(ARBOL, CON_MARTA, HOY)).toEqual({ ok: false, motivo: "pareja_repetida" });
    expect(avisar).not.toHaveBeenCalled();
    expect(guardar).toHaveBeenCalledTimes(1);
  });

  it("si las dos capas no coinciden, da el motivo de Postgres y avisa", async () => {
    const { anadir, avisar } = rechazando({ motivo: "no_coincidieron" });

    expect(await anadir(ARBOL, CON_MARTA, HOY)).toStrictEqual({ ok: false, motivo: "no_coincidieron" });
    expect(avisar).toHaveBeenCalledWith(expect.objectContaining({ code: "arbol.desacuerdo", message: "no_coincidieron" }));
  });

  it.each([
    [{ nombrada: idDe("marta") }, { nombrados: { inicio: { nombre: "marta", apellidos: "" } } }],
    [{}, {}],
  ])("de un campo (%j), nombra a la persona que diga Postgres", async (detalle, esperado) => {
    const errores = { inicio: "tras_morir" };
    const { anadir, avisar } = rechazando({ motivo: "datos_no_validos", errores, ...detalle });

    expect(await anadir(ARBOL, CON_MARTA, HOY)).toStrictEqual({ ok: false, motivo: "datos_no_validos", errores, ...esperado });
    expect(avisar).toHaveBeenCalledWith(expect.objectContaining({ message: "inicio.tras_morir" }));
  });
});
