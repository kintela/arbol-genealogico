import { describe, expect, it } from "vitest";
import { verParejas } from "@/features/arbol/application/ver-parejas";
import type { Pareja } from "@/features/arbol/domain/pareja";
import { leerParejaId } from "@/features/arbol/domain/pareja-id";
import { createInMemoryArbolRepository } from "@/features/arbol/infrastructure/in-memory-arbol-repository";
import { idDe } from "../../../../utils/persona-id";
import { ARBOL, OTRO_ARBOL, almacenDe, arbolDe, persona } from "./datos";

const [personaAId, personaBId] = [idDe("juan"), idDe("marta")];
const JUAN_Y_MARTA: Pareja = { id: leerParejaId(idDe("jm"))!, personaAId, personaBId, tipo: "casados", inicio: null, fin: null };
const FAMILIA = arbolDe(["juan", "marta", "eva"]);

describe("verParejas", () => {
  it("da la persona de la ficha, sus parejas y a quién se puede ofrecer, con el rol", async () => {
    const repo = createInMemoryArbolRepository(almacenDe(FAMILIA, { rol: "lector", parejas: [JUAN_Y_MARTA] }));

    expect(await verParejas(repo)(ARBOL, idDe("juan"))).toEqual({
      ok: true,
      rol: "lector",
      ficha: {
        persona: persona("juan"),
        parejas: [{ persona: persona("marta"), pareja: JUAN_Y_MARTA }],
        candidatos: [persona("eva")],
      },
    });
  });

  it.each([null, idDe("nadie")])("si la ficha no está en el árbol (%s), no hay parejas que enseñar, ni una lista vacía", async (id) => {
    const repo = createInMemoryArbolRepository(almacenDe(FAMILIA));

    expect(await verParejas(repo)(ARBOL, id)).toEqual({ ok: true, rol: "propietario", ficha: null });
  });

  it.each([
    [{ sesion: false }, ARBOL, "sin_sesion"],
    [{}, OTRO_ARBOL, "arbol_no_disponible"],
  ])("sin acceso (%j) no enseña nada (RF-27 y RF-41)", async (cambios, arbolId, motivo) => {
    const repo = createInMemoryArbolRepository(almacenDe(FAMILIA, { parejas: [JUAN_Y_MARTA], ...cambios }));

    expect(await verParejas(repo)(arbolId, idDe("juan"))).toEqual({ ok: false, motivo });
  });
});
