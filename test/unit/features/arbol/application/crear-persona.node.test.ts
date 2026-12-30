import { describe, expect, it, vi } from "vitest";
import { crearPersona } from "@/features/arbol/application/crear-persona";
import { listarPersonas } from "@/features/arbol/application/listar-personas";
import { createInMemoryArbolRepository } from "@/features/arbol/infrastructure/in-memory-arbol-repository";
import { ARBOL, almacenDe, arbolDe, entrada, HOY } from "./datos";
import { idDe } from "../../../../utils/persona-id";

function preparar(arbol = arbolDe([])) {
  const almacen = almacenDe(arbol);
  const repo = createInMemoryArbolRepository(almacen);
  return { almacen, crear: crearPersona({ repo, avisar: vi.fn() }), listar: () => listarPersonas(repo)(ARBOL) };
}

describe("crearPersona", () => {
  it("añade la ficha y aparece en la lista con los datos guardados", async () => {
    const { crear, listar } = preparar();

    const resultado = await crear(ARBOL, entrada({ apellidos: "Robles Vega", nacimiento: "1867" }), {
      id: idDe("id-ana"),
      hoy: HOY,
    });

    expect(resultado).toEqual({ ok: true, id: idDe("id-ana"), primera: true });
    expect(await listar()).toMatchObject({
      ok: true,
      personas: [{ id: idDe("id-ana"), nombre: "Ana", apellidos: "Robles Vega", nacimiento: "1867", defuncion: null }],
    });
  });

  it("con datos no válidos devuelve los errores y no guarda", async () => {
    const { crear, listar } = preparar();

    const resultado = await crear(ARBOL, entrada({ nombre: " " }), { id: idDe("id-ana"), hoy: HOY });

    expect(resultado).toEqual({ ok: false, motivo: "datos_no_validos", errores: { nombre: "obligatorio" } });
    expect(await listar()).toMatchObject({ ok: true, personas: [] });
  });
});

describe("crearPersona en un árbol con fichas", () => {
  it("dice que no es la primera", async () => {
    const { crear } = preparar(arbolDe(["luis"]));

    await expect(crear(ARBOL, entrada(), { id: idDe("id-ana"), hoy: HOY })).resolves.toMatchObject({ primera: false });
  });
});

describe("listarPersonas", () => {
  it("devuelve las personas ordenadas como en la lista", async () => {
    const { crear, almacen, listar } = preparar();
    await crear(ARBOL, entrada({ nombre: "Luis", apellidos: "Robles Mar" }), { id: idDe("luis"), hoy: HOY });
    await crear(ARBOL, entrada({ apellidos: "Álvarez Gil" }), { id: idDe("ana"), hoy: HOY });

    expect(almacen.arbol.personas).toHaveLength(2);
    expect(await listar()).toMatchObject({ ok: true, personas: [{ id: idDe("ana") }, { id: idDe("luis") }] });
  });
});

describe("crearPersona: peticiones simultáneas", () => {
  it("con 499 fichas, de dos altas a la vez solo entra una", async () => {
    const { almacen, crear } = preparar(arbolDe(Array.from({ length: 499 }, (_, i) => `p${i}`)));

    const resultados = await Promise.all([
      crear(ARBOL, entrada(), { id: idDe("una"), hoy: HOY }),
      crear(ARBOL, entrada(), { id: idDe("otra"), hoy: HOY }),
    ]);

    expect(resultados).toEqual([{ ok: true, id: idDe("una"), primera: false }, { ok: false, motivo: "limite_de_fichas" }]);
    expect(almacen.arbol.personas).toHaveLength(500);
  });
});
