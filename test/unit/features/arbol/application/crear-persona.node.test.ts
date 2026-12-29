import { describe, expect, it } from "vitest";
import { crearPersona } from "@/features/arbol/application/crear-persona";
import { listarPersonas } from "@/features/arbol/application/listar-personas";
import { createInMemoryArbolRepository } from "@/features/arbol/infrastructure/in-memory-arbol-repository";
import { arbolDe, entrada, HOY } from "./datos";

describe("crearPersona", () => {
  it("añade la ficha y aparece en la lista con los datos guardados", async () => {
    const repo = createInMemoryArbolRepository();

    const resultado = await crearPersona(repo)(entrada({ apellidos: "Robles Vega", nacimiento: "1867" }), {
      id: "id-ana",
      hoy: HOY,
    });

    expect(resultado).toEqual({ ok: true, id: "id-ana" });
    expect(await listarPersonas(repo)()).toEqual([
      { id: "id-ana", nombre: "Ana", apellidos: "Robles Vega", nacimiento: "1867", defuncion: null },
    ]);
  });

  it("con datos no válidos devuelve los errores y no guarda", async () => {
    const repo = createInMemoryArbolRepository();

    const resultado = await crearPersona(repo)(entrada({ nombre: " " }), { id: "id-ana", hoy: HOY });

    expect(resultado).toEqual({ ok: false, motivo: "datos_no_validos", errores: { nombre: "obligatorio" } });
    expect(await listarPersonas(repo)()).toEqual([]);
  });
});

describe("listarPersonas", () => {
  it("devuelve las personas ordenadas como en la lista", async () => {
    const repo = createInMemoryArbolRepository();
    await crearPersona(repo)(entrada({ nombre: "Luis", apellidos: "Robles Mar" }), { id: "luis", hoy: HOY });
    await crearPersona(repo)(entrada({ apellidos: "Álvarez Gil" }), { id: "ana", hoy: HOY });

    expect((await listarPersonas(repo)()).map((p) => p.id)).toEqual(["ana", "luis"]);
  });
});

describe("crearPersona: peticiones simultáneas", () => {
  it("con 499 fichas, de dos altas a la vez solo entra una", async () => {
    const repo = createInMemoryArbolRepository({ arbol: arbolDe(Array.from({ length: 499 }, (_, i) => `p${i}`)) });
    const crear = crearPersona(repo);

    const resultados = await Promise.all([
      crear(entrada(), { id: "una", hoy: HOY }),
      crear(entrada(), { id: "otra", hoy: HOY }),
    ]);

    expect(resultados).toEqual([{ ok: true, id: "una" }, { ok: false, motivo: "limite_de_fichas" }]);
    expect((await repo.leer()).personas).toHaveLength(500);
  });
});
