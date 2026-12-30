import { describe, expect, it } from "vitest";
import { almacenDe, ARBOL, arbolDe, persona } from "../application/datos";
import { idDe } from "../../../../utils/persona-id";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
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
