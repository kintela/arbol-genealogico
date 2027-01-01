import { describe, expect, it } from "vitest";
import { almacenDe, ARBOL, arbolDe, persona } from "../application/datos";
import { idDe } from "../../../../utils/persona-id";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import type { Pareja } from "@/features/arbol/domain/pareja";
import { leerParejaId } from "@/features/arbol/domain/pareja-id";
import { createInMemoryArbolRepository } from "@/features/arbol/infrastructure/in-memory-arbol-repository";

describe("guardar en memoria repite las reglas, como los triggers de Postgres", () => {
  const conNacimiento = (nombre: string, nacimiento: string) => ({ ...persona(nombre), nacimiento: nacimiento as FechaParcial });
  const ana = conNacimiento("ana", "1867");
  const luis = conNacimiento("luis", "1840");
  const LUIS_DE_ANA = { hijoId: idDe("ana"), progenitorId: idDe("luis") };

  it.each([
    conNacimiento("luis", "1900"),
    conNacimiento("ana", "1840"),
  ])("los 12 años al editar a $nombre devuelven el vínculo", async (editada) => {
    const arbol = { personas: [ana, luis, persona("eva")], filiaciones: [{ hijoId: idDe("eva"), progenitorId: idDe("luis") }, LUIS_DE_ANA] };
    const almacen = almacenDe(arbol);

    const rechazo = await createInMemoryArbolRepository(almacen).guardar(ARBOL, { tipo: "editar_persona", dato: editada });

    expect(rechazo).toEqual({ motivo: "edad_minima", vinculo: LUIS_DE_ANA });
    expect(almacen.arbol).toBe(arbol);
  });

  it("no edita a quien ya no está", async () => {
    const almacen = almacenDe(arbolDe([]));

    const rechazo = await createInMemoryArbolRepository(almacen).guardar(ARBOL, { tipo: "editar_persona", dato: ana });

    expect(rechazo).toEqual({ motivo: "ficha_no_disponible" });
  });

  it("no quita progenitores de una ficha que ya no está", async () => {
    const almacen = almacenDe(arbolDe([]));

    const rechazo = await createInMemoryArbolRepository(almacen).guardar(ARBOL, { tipo: "quitar_filiacion", dato: LUIS_DE_ANA });

    expect(rechazo).toEqual({ motivo: "ficha_no_disponible" });
  });
});

describe("añadir un progenitor en memoria, con parejas", () => {
  const pareja: Pareja = {
    id: leerParejaId(idDe("pareja1"))!,
    personaAId: idDe("ana"),
    personaBId: idDe("luis"),
    tipo: "casados",
    inicio: null,
    fin: null,
  };
  const preparar = () => {
    const almacen = almacenDe(arbolDe(["ana", "luis", "eva"]), { parejas: [pareja] });
    return { almacen, repo: createInMemoryArbolRepository(almacen) };
  };
  const vinculo = (hijo: string, progenitor: string) => ({
    tipo: "anadir_filiacion" as const,
    dato: { hijoId: idDe(hijo), progenitorId: idDe(progenitor) },
  });

  it("rechaza el que deja en línea a una pareja, con sus dos personas, y no guarda", async () => {
    const { almacen, repo } = preparar();

    const rechazo = await repo.guardar(ARBOL, vinculo("ana", "luis"));

    expect(rechazo).toEqual({ motivo: "pareja_parentesco", pareja: [idDe("ana"), idDe("luis")] });
    expect(almacen.arbol.filiaciones).toEqual([]);
  });

  it("guarda el que no afecta a ninguna, sin mezclar las parejas con el árbol", async () => {
    const { almacen, repo } = preparar();

    expect(await repo.guardar(ARBOL, vinculo("ana", "eva"))).toBeNull();

    expect(almacen.arbol).toEqual(arbolDe(["ana", "luis", "eva"], vinculo("ana", "eva").dato));
    expect(almacen.parejas).toEqual([pareja]);
  });
});

describe("cambiar una pareja en memoria", () => {
  const pareja = (una: string, otra: string): Pareja => ({
    id: leerParejaId(idDe(`${una}-${otra}`))!,
    personaAId: idDe(una),
    personaBId: idDe(otra),
    tipo: "casados",
    inicio: null,
    fin: null,
  });
  const [conAna, conEva] = [pareja("luis", "ana"), pareja("luis", "eva")];
  const preparar = () => {
    const almacen = almacenDe(arbolDe(["luis", "ana", "eva"]), { parejas: [conAna, conEva] });
    return { almacen, repo: createInMemoryArbolRepository(almacen) };
  };
  const cambio = (dato: Partial<Pareja>) => ({ tipo: "cambiar_pareja" as const, dato: { ...conEva, ...dato } });

  it("solo toca la que se pide", async () => {
    const { almacen, repo } = preparar();

    expect(await repo.guardar(ARBOL, cambio({ tipo: "separados" }))).toBeNull();

    expect(almacen.parejas).toEqual([conAna, { ...conEva, tipo: "separados" }]);
  });

  it.each([
    [{ inicio: "1890" as FechaParcial, fin: "1889" as FechaParcial }, { motivo: "datos_no_validos", errores: { fin: "anterior_al_inicio" } }],
    [{ id: leerParejaId(idDe("quitada"))! }, { motivo: "pareja_no_disponible" }],
  ])("rechaza %j sin guardar nada", async (dato, rechazo) => {
    const { almacen, repo } = preparar();

    expect(await repo.guardar(ARBOL, cambio(dato))).toStrictEqual(rechazo);

    expect(almacen.parejas).toEqual([conAna, conEva]);
  });
});

describe("editar en memoria a quien tiene parejas", () => {
  const conMarta: Pareja = {
    id: leerParejaId(idDe("pareja1"))!,
    personaAId: idDe("juan"),
    personaBId: idDe("marta"),
    tipo: "casados",
    inicio: "1890" as FechaParcial,
    fin: null,
  };

  it("rechaza, como Postgres, con el motivo de un solo campo y el id de la pareja, y no guarda", async () => {
    const arbol = arbolDe(["juan", "marta"]);
    const almacen = almacenDe(arbol, { parejas: [conMarta] });
    const dato = { ...persona("juan"), nacimiento: "1891" as FechaParcial, defuncion: "1889" as FechaParcial };

    const rechazo = await createInMemoryArbolRepository(almacen).guardar(ARBOL, { tipo: "editar_persona", dato });

    expect(rechazo).toEqual({ motivo: "datos_no_validos", errores: { nacimiento: "tras_inicio" }, nombrada: idDe("marta") });
    expect(almacen.arbol).toBe(arbol);
  });

  it("guarda la que encaja", async () => {
    const almacen = almacenDe(arbolDe(["juan", "marta"]), { parejas: [conMarta] });
    const dato = { ...persona("juan"), nacimiento: "1867" as FechaParcial };

    expect(await createInMemoryArbolRepository(almacen).guardar(ARBOL, { tipo: "editar_persona", dato })).toBeNull();
    expect(almacen.arbol.personas[0]).toEqual(dato);
  });
});
