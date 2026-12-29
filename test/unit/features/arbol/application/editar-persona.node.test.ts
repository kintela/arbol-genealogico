import { describe, expect, it } from "vitest";
import { anadirProgenitor } from "@/features/arbol/application/anadir-progenitor";
import { crearPersona } from "@/features/arbol/application/crear-persona";
import { editarPersona } from "@/features/arbol/application/editar-persona";
import { createInMemoryArbolRepository } from "@/features/arbol/infrastructure/in-memory-arbol-repository";
import type { Arbol } from "@/features/arbol/domain/arbol";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import { arbolDe, entrada, HOY, persona } from "./datos";

const ANA_HIJA_DE_LUIS = arbolDe(["ana", "luis"], { hijoId: "ana", progenitorId: "luis" });

describe("editarPersona", () => {
  it("actualiza la ficha y conserva sus progenitores", async () => {
    const repo = createInMemoryArbolRepository({ arbol: ANA_HIJA_DE_LUIS });

    const resultado = await editarPersona(repo)("ana", entrada({ nombre: "Anna", nacimiento: "1867" }), HOY);

    expect(resultado).toEqual({ ok: true });
    const { personas, filiaciones } = await repo.leer();
    expect(personas[0]).toEqual({ id: "ana", nombre: "Anna", apellidos: "", nacimiento: "1867", defuncion: null });
    expect(filiaciones).toEqual(ANA_HIJA_DE_LUIS.filiaciones);
  });

  it("conserva los datos de la última edición guardada", async () => {
    const repo = createInMemoryArbolRepository({ arbol: ANA_HIJA_DE_LUIS });

    await editarPersona(repo)("ana", entrada({ nombre: "Anna" }), HOY);
    await editarPersona(repo)("ana", entrada({ nombre: "Anita" }), HOY);

    expect((await repo.leer()).personas[0]?.nombre).toBe("Anita");
  });


  it("con datos no válidos devuelve los errores y no cambia nada", async () => {
    const repo = createInMemoryArbolRepository({ arbol: ANA_HIJA_DE_LUIS });

    const resultado = await editarPersona(repo)("ana", entrada({ nombre: "" }), HOY);

    expect(resultado).toEqual({ ok: false, motivo: "datos_no_validos", errores: { nombre: "obligatorio" } });
    expect(await repo.leer()).toBe(ANA_HIJA_DE_LUIS);
  });


  it("no guarda nada si la ficha ya no existe", async () => {
    const repo = createInMemoryArbolRepository({ arbol: ANA_HIJA_DE_LUIS });

    const resultado = await editarPersona(repo)("otra", entrada(), HOY);

    expect(resultado).toEqual({ ok: false, motivo: "ficha_no_disponible" });
    expect(await repo.leer()).toBe(ANA_HIJA_DE_LUIS);
  });
});

const SIN_VINCULO: Arbol = {
  personas: [{ ...persona("luis"), nacimiento: "1840" as FechaParcial }, { ...persona("ana"), nacimiento: "1867" as FechaParcial }],
  filiaciones: [],
};
const LUIS_DE_ANA = { hijoId: "ana", progenitorId: "luis" };

describe("editarPersona: 12 años de diferencia", () => {
  it("un rechazo no cambia lo guardado", async () => {
    const arbol: Arbol = { ...SIN_VINCULO, filiaciones: [LUIS_DE_ANA] };
    const repo = createInMemoryArbolRepository({ arbol });

    const resultado = await editarPersona(repo)("luis", entrada({ nombre: "Lucas", nacimiento: "1900" }), HOY);

    expect(resultado).toMatchObject({ ok: false, motivo: "datos_no_validos" });
    expect(await repo.leer()).toBe(arbol);
  });

  it("añadir a Luis y editarlo a 1900 a la vez: se acepta el alta y se rechaza la edición", async () => {
    const repo = createInMemoryArbolRepository({ arbol: SIN_VINCULO });

    const [alta, edicion] = await Promise.all([
      anadirProgenitor(repo)(LUIS_DE_ANA),
      editarPersona(repo)("luis", entrada({ nombre: "Luis", nacimiento: "1900" }), HOY),
    ]);

    expect(alta).toEqual({ ok: true });
    expect(edicion).toMatchObject({ ok: false, motivo: "datos_no_validos" });
    const { personas, filiaciones } = await repo.leer();
    expect(personas[0]?.nacimiento).toBe("1840");
    expect(filiaciones).toEqual([LUIS_DE_ANA]);
  });

  it("las mismas peticiones en el orden contrario: se acepta la edición y se rechaza el alta", async () => {
    const repo = createInMemoryArbolRepository({ arbol: SIN_VINCULO });

    const [edicion, alta] = await Promise.all([
      editarPersona(repo)("luis", entrada({ nombre: "Luis", nacimiento: "1900" }), HOY),
      anadirProgenitor(repo)(LUIS_DE_ANA),
    ]);

    expect(edicion).toEqual({ ok: true });
    expect(alta).toEqual({ ok: false, motivo: "edad_minima" });
    const { personas, filiaciones } = await repo.leer();
    expect(personas[0]?.nacimiento).toBe("1900");
    expect(filiaciones).toEqual([]);
  });
});

describe("árbol nuevo tras un reinicio", () => {
  it("empieza vacío", async () => {
    expect(await createInMemoryArbolRepository().leer()).toEqual({ personas: [], filiaciones: [] });
  });

  it("un formulario antiguo no modifica a la persona creada después", async () => {
    const repo = createInMemoryArbolRepository();
    await crearPersona(repo)(entrada({ nombre: "Juan" }), { id: "id-juan", hoy: HOY });

    const resultado = await editarPersona(repo)("id-ana", entrada({ nombre: "Anna" }), HOY);

    expect(resultado).toEqual({ ok: false, motivo: "ficha_no_disponible" });
    expect((await repo.leer()).personas.map((p) => p.nombre)).toEqual(["Juan"]);
  });
});
