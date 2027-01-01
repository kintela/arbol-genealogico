import { describe, expect, it, vi } from "vitest";
import { anadirProgenitor } from "@/features/arbol/application/anadir-progenitor";
import { cambiarPareja } from "@/features/arbol/application/cambiar-pareja";
import { crearPersona } from "@/features/arbol/application/crear-persona";
import { editarPersona } from "@/features/arbol/application/editar-persona";
import { createInMemoryArbolRepository } from "@/features/arbol/infrastructure/in-memory-arbol-repository";
import type { Arbol, Filiacion } from "@/features/arbol/domain/arbol";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import type { Pareja } from "@/features/arbol/domain/pareja";
import { leerParejaId } from "@/features/arbol/domain/pareja-id";
import type { EntradaPersona } from "@/features/arbol/domain/persona";
import type { PersonaId } from "@/features/arbol/domain/persona-id";
import { ARBOL, almacenDe, arbolDe, entrada, HOY, persona } from "./datos";
import { idDe } from "../../../../utils/persona-id";

const ANA_HIJA_DE_LUIS = arbolDe(["ana", "luis"], { hijoId: idDe("ana"), progenitorId: idDe("luis") });

function preparar(arbol = ANA_HIJA_DE_LUIS) {
  const almacen = almacenDe(arbol);
  const repo = createInMemoryArbolRepository(almacen);
  const puertos = { repo, avisar: vi.fn() };
  const editarFicha = editarPersona(puertos);
  const editar = (id: PersonaId, datos: EntradaPersona) => editarFicha(ARBOL, { id, entrada: datos, hoy: HOY });
  const crearEn = crearPersona(puertos);
  const anadirEn = anadirProgenitor(puertos);
  return { almacen, editar, crearEn, anadir: (filiacion: Filiacion) => anadirEn(ARBOL, filiacion) };
}

describe("editarPersona", () => {
  it("actualiza la ficha y conserva sus progenitores", async () => {
    const { almacen, editar } = preparar();

    const resultado = await editar(idDe("ana"), entrada({ nombre: "Anna", nacimiento: "1867" }));

    expect(resultado).toEqual({ ok: true });
    const { personas, filiaciones } = almacen.arbol;
    expect(personas[0]).toEqual({ id: idDe("ana"), nombre: "Anna", apellidos: "", nacimiento: "1867", defuncion: null });
    expect(filiaciones).toEqual(ANA_HIJA_DE_LUIS.filiaciones);
  });

  it("guarda la ficha editada aunque no sea la primera", async () => {
    const { almacen, editar } = preparar();

    await editar(idDe("luis"), entrada({ nombre: "Lucas" }));

    expect(almacen.arbol.personas.map((p) => p.nombre)).toEqual(["ana", "Lucas"]);
  });

  it("conserva los datos de la última edición guardada", async () => {
    const { almacen, editar } = preparar();

    await editar(idDe("ana"), entrada({ nombre: "Anna" }));
    await editar(idDe("ana"), entrada({ nombre: "Anita" }));

    expect(almacen.arbol.personas[0]?.nombre).toBe("Anita");
  });


  it("con datos no válidos devuelve los errores y no cambia nada", async () => {
    const { almacen, editar } = preparar();

    const resultado = await editar(idDe("ana"), entrada({ nombre: "" }));

    expect(resultado).toEqual({ ok: false, motivo: "datos_no_validos", errores: { nombre: "obligatorio" } });
    expect(almacen.arbol).toBe(ANA_HIJA_DE_LUIS);
  });


  it("no guarda nada si la ficha ya no existe", async () => {
    const { almacen, editar } = preparar();

    const resultado = await editar(idDe("otra"), entrada());

    expect(resultado).toEqual({ ok: false, motivo: "ficha_no_disponible" });
    expect(almacen.arbol).toBe(ANA_HIJA_DE_LUIS);
  });
});

const SIN_VINCULO: Arbol = {
  personas: [{ ...persona("luis"), nacimiento: "1840" as FechaParcial }, { ...persona("ana"), nacimiento: "1867" as FechaParcial }],
  filiaciones: [],
};
const LUIS_DE_ANA = { hijoId: idDe("ana"), progenitorId: idDe("luis") };

describe("editarPersona: 12 años de diferencia", () => {
  it("un rechazo no cambia lo guardado", async () => {
    const arbol: Arbol = { ...SIN_VINCULO, filiaciones: [LUIS_DE_ANA] };
    const { almacen, editar } = preparar(arbol);

    const resultado = await editar(idDe("luis"), entrada({ nombre: "Lucas", nacimiento: "1900" }));

    expect(resultado).toMatchObject({ ok: false, motivo: "datos_no_validos" });
    expect(almacen.arbol).toBe(arbol);
  });

  it("añadir a Luis y editarlo a 1900 a la vez: se acepta el alta y se rechaza la edición", async () => {
    const { almacen, editar, anadir } = preparar(SIN_VINCULO);

    const [alta, edicion] = await Promise.all([
      anadir(LUIS_DE_ANA),
      editar(idDe("luis"), entrada({ nombre: "Luis", nacimiento: "1900" })),
    ]);

    expect(alta).toEqual({ ok: true });
    expect(edicion).toMatchObject({ ok: false, motivo: "datos_no_validos" });
    const { personas, filiaciones } = almacen.arbol;
    expect(personas[0]?.nacimiento).toBe("1840");
    expect(filiaciones).toEqual([LUIS_DE_ANA]);
  });

  it("las mismas peticiones en el orden contrario: se acepta la edición y se rechaza el alta", async () => {
    const { almacen, editar, anadir } = preparar(SIN_VINCULO);

    const [edicion, alta] = await Promise.all([
      editar(idDe("luis"), entrada({ nombre: "Luis", nacimiento: "1900" })),
      anadir(LUIS_DE_ANA),
    ]);

    expect(edicion).toEqual({ ok: true });
    expect(alta).toEqual({ ok: false, motivo: "edad_minima" });
    const { personas, filiaciones } = almacen.arbol;
    expect(personas[0]?.nacimiento).toBe("1900");
    expect(filiaciones).toEqual([]);
  });
});

const JUAN_Y_MARTA: Pareja = {
  id: leerParejaId(idDe("pareja1"))!,
  personaAId: idDe("juan"),
  personaBId: idDe("marta"),
  tipo: "casados",
  inicio: null,
  fin: null,
};

describe("editarPersona: las parejas", () => {
  const conPareja = () => {
    const almacen = almacenDe(arbolDe(["juan", "marta"]), { parejas: [{ ...JUAN_Y_MARTA, inicio: "1890" as FechaParcial }] });
    return { almacen, repo: createInMemoryArbolRepository(almacen) };
  };
  const NACE_EN_1891 = { id: idDe("juan"), entrada: entrada({ nombre: "Joan", nacimiento: "1891" }), hoy: HOY };

  it("rechaza lo que no encaja, nombra a la pareja y no guarda nada", async () => {
    const { almacen, repo } = conPareja();

    const resultado = await editarPersona({ repo, avisar: vi.fn() })(ARBOL, NACE_EN_1891);

    expect(resultado).toEqual({
      ok: false,
      motivo: "datos_no_validos",
      errores: { nacimiento: "tras_inicio" },
      nombrados: { nacimiento: { nombre: "marta", apellidos: "" } },
    });
    expect(almacen.arbol.personas[0]?.nombre).toBe("juan");
  });

  it("si solo rechaza el almacén, nombra a quien este dice y avisa del desacuerdo", async () => {
    const almacen = almacenDe(arbolDe(["juan", "marta"]));
    const repo = createInMemoryArbolRepository(almacen);
    vi.spyOn(repo, "guardar").mockResolvedValue({
      motivo: "datos_no_validos",
      errores: { nacimiento: "tras_inicio" },
      nombrada: idDe("marta"),
    });
    const avisar = vi.fn();

    const resultado = await editarPersona({ repo, avisar })(ARBOL, NACE_EN_1891);

    expect(resultado).toEqual({
      ok: false,
      motivo: "datos_no_validos",
      errores: { nacimiento: "tras_inicio" },
      nombrados: { nacimiento: { nombre: "marta", apellidos: "" } },
    });
    expect(avisar).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining("nacimiento.tras_inicio") }));
  });

  it("poner el inicio y cambiar el nacimiento a la vez: se acepta una", async () => {
    const almacen = almacenDe(arbolDe(["juan", "marta"]), { parejas: [JUAN_Y_MARTA] });
    const puertos = { repo: createInMemoryArbolRepository(almacen), avisar: vi.fn() };
    const cambio = { personaId: idDe("juan"), parejaId: JUAN_Y_MARTA.id, entrada: { tipo: "casados", inicio: "1890", fin: "" } };

    const [inicio, nacimiento] = await Promise.all([
      cambiarPareja(puertos)(ARBOL, cambio, HOY),
      editarPersona(puertos)(ARBOL, NACE_EN_1891),
    ]);

    expect(inicio).toEqual({ ok: true });
    expect(nacimiento).toMatchObject({ ok: false, errores: { nacimiento: "tras_inicio" } });
    expect(puertos.avisar).not.toHaveBeenCalled();
  });
});

describe("árbol nuevo tras un reinicio", () => {
  it("un formulario antiguo no modifica a la persona creada después", async () => {
    const { almacen, editar, crearEn } = preparar(arbolDe([]));
    await crearEn(ARBOL, entrada({ nombre: "Juan" }), { id: idDe("id-juan"), hoy: HOY });

    const resultado = await editar(idDe("id-ana"), entrada({ nombre: "Anna" }));

    expect(resultado).toEqual({ ok: false, motivo: "ficha_no_disponible" });
    expect(almacen.arbol.personas.map((p) => p.nombre)).toEqual(["Juan"]);
  });
});
