import { describe, expect, it } from "vitest";
import { listarPersonas } from "@/features/arbol/application/listar-personas";
import { verFicha } from "@/features/arbol/application/ver-ficha";
import { createInMemoryArbolRepository } from "@/features/arbol/infrastructure/in-memory-arbol-repository";
import { ARBOL, OTRO_ARBOL, almacenDe, arbolDe, persona } from "./datos";
import { idDe } from "../../../../utils/persona-id";

const ANA_HIJA_DE_LUIS = arbolDe(["ana", "luis"], { hijoId: idDe("ana"), progenitorId: idDe("luis") });

describe("verFicha", () => {
  it("devuelve la persona con sus progenitores", async () => {
    const repo = createInMemoryArbolRepository(almacenDe(ANA_HIJA_DE_LUIS, { rol: "lector" }));

    expect(await verFicha(repo)(ARBOL, idDe("ana"))).toMatchObject({
      ok: true,
      ficha: { persona: persona("ana"), progenitores: [persona("luis")] },
    });
  });

  it("devuelve null si la ficha no existe", async () => {
    const repo = createInMemoryArbolRepository(almacenDe());

    expect(await verFicha(repo)(ARBOL, idDe("ana"))).toEqual({ ok: true, rol: "propietario", ficha: null });
  });

  it("de un árbol del que no es miembro no enseña nada", async () => {
    const repo = createInMemoryArbolRepository(almacenDe(ANA_HIJA_DE_LUIS));

    expect(await verFicha(repo)(OTRO_ARBOL, idDe("ana"))).toEqual({ ok: false, motivo: "arbol_no_disponible" });
    expect(await listarPersonas(repo)(OTRO_ARBOL)).toEqual({ ok: false, motivo: "arbol_no_disponible" });
  });
});

describe("lo que acompaña a la lectura, para pintar la pantalla", () => {
  it("la lista trae el nombre del árbol y el rol con el que se mira ahora (RF-23, RF-25, RF-38)", async () => {
    const almacen = almacenDe(arbolDe(["ana"]), { rol: "editor" });
    const repo = createInMemoryArbolRepository(almacen);

    expect(await listarPersonas(repo)(ARBOL)).toMatchObject({ nombre: "Familia Robles", rol: "editor" });
    Object.assign(almacen, { nombre: "Familia Mar", rol: "lector" });
    expect(await listarPersonas(repo)(ARBOL)).toMatchObject({ nombre: "Familia Mar", rol: "lector" });
  });

  it("la ficha trae el rol (RF-23)", async () => {
    const repo = createInMemoryArbolRepository(almacenDe(ANA_HIJA_DE_LUIS, { rol: "lector" }));

    expect(await verFicha(repo)(ARBOL, idDe("ana"))).toMatchObject({ rol: "lector" });
  });
});
