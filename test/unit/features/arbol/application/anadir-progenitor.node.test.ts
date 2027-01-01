import { describe, expect, it, vi } from "vitest";
import { anadirProgenitor } from "@/features/arbol/application/anadir-progenitor";
import type { Pareja } from "@/features/arbol/domain/pareja";
import { leerParejaId } from "@/features/arbol/domain/pareja-id";
import { createInMemoryArbolRepository, type Almacen } from "@/features/arbol/infrastructure/in-memory-arbol-repository";
import { ARBOL, almacenDe, arbolDe } from "./datos";
import { idDe } from "../../../../utils/persona-id";

const PERSONAS = ["ana", "luis", "eva", "juan"];
const ANA_Y_LUIS = { hijoId: idDe("ana"), progenitorId: idDe("luis") };

const pareja = (una: string, otra: string): Pareja => ({
  id: leerParejaId(idDe("pareja1"))!,
  personaAId: idDe(una),
  personaBId: idDe(otra),
  tipo: "casados",
  inicio: null,
  fin: null,
});

const nombres = (...de: string[]) => de.map((nombre) => ({ nombre, apellidos: "" }));

function preparar(arbol = arbolDe(PERSONAS), cambios: Partial<Almacen> = {}) {
  const almacen = almacenDe(arbol, cambios);
  const repo = createInMemoryArbolRepository(almacen);
  return { almacen, anadir: anadirProgenitor({ repo, avisar: vi.fn() }) };
}

describe("anadirProgenitor", () => {
  it("guarda el vínculo", async () => {
    const { almacen, anadir } = preparar();

    expect(await anadir(ARBOL, ANA_Y_LUIS)).toEqual({ ok: true });
    expect(almacen.arbol.filiaciones).toEqual([ANA_Y_LUIS]);
  });


  it.each([
    ["ficha_no_disponible", { hijoId: idDe("otra"), progenitorId: idDe("luis") }],
    ["ficha_no_disponible", { hijoId: idDe("otra"), progenitorId: idDe("nadie") }],
    ["uno_mismo", { hijoId: idDe("ana"), progenitorId: idDe("ana") }],
    ["progenitor_no_disponible", { hijoId: idDe("ana"), progenitorId: idDe("nadie") }],
  ])("rechaza con %s y no cambia nada", async (motivo, filiacion) => {
    const arbol = arbolDe(PERSONAS, ANA_Y_LUIS);
    const { almacen, anadir } = preparar(arbol);

    expect(await anadir(ARBOL, filiacion)).toEqual({ ok: false, motivo });
    expect(almacen.arbol).toBe(arbol);
  });

  it("si dejaría en línea a una pareja, da sus nombres en el orden de la lista y no cambia nada", async () => {
    const arbol = arbolDe(PERSONAS);
    const { almacen, anadir } = preparar(arbol, { parejas: [pareja("luis", "ana")] });

    expect(await anadir(ARBOL, ANA_Y_LUIS)).toEqual({ ok: false, motivo: "pareja_parentesco", pareja: nombres("ana", "luis") });
    expect(almacen.arbol).toBe(arbol);
  });

  it("si solo lo rechaza el almacén, nombra a las dos personas que él diga, en el orden de la lista", async () => {
    const repo = createInMemoryArbolRepository(almacenDe(arbolDe(PERSONAS)));
    const guardar = vi.fn().mockResolvedValue({ motivo: "pareja_parentesco", pareja: [idDe("luis"), idDe("eva")] });
    const avisar = vi.fn();

    const resultado = await anadirProgenitor({ repo: { ...repo, guardar }, avisar })(ARBOL, ANA_Y_LUIS);

    expect(resultado).toEqual({ ok: false, motivo: "pareja_parentesco", pareja: nombres("eva", "luis") });
    expect(avisar).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ message: "pareja_parentesco" }));
  });

  it("de dos peticiones a la vez sobre Ana con un progenitor, acepta una", async () => {
    const { almacen, anadir } = preparar(arbolDe(PERSONAS, ANA_Y_LUIS));

    const resultados = await Promise.all([
      anadir(ARBOL, { hijoId: idDe("ana"), progenitorId: idDe("eva") }),
      anadir(ARBOL, { hijoId: idDe("ana"), progenitorId: idDe("juan") }),
    ]);

    expect(resultados).toEqual([{ ok: true }, { ok: false, motivo: "maximo_progenitores" }]);
    expect(almacen.arbol.filiaciones).toHaveLength(2);
  });
});
