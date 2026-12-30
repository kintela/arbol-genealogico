// Operaciones simultáneas sobre el mismo árbol (RF-31). Cada petición llega por su propia conexión.
import { describe, expect, it } from "vitest";
import { arbolDe, cuentaCompleta, personaEn, progenitorDe } from "../soporte/arboles";
import { ejecutarSql } from "../soporte/sql";

const VECES = 20;

describe("dos altas a la vez con 499 fichas", () => {
  it(
    "guardan una y rechazan la otra: quedan 500",
    async () => {
      const ana = await cuentaCompleta();
      const arbol = arbolDe(ana, "Familia Robles");
      ejecutarSql("insert into public.personas (arbol_id, nombre) select :'arbol', 'Otra' from generate_series(1, 499);", { arbol });
      const alta = (nombre: string) => ana.cliente.from("personas").insert({ arbol_id: arbol, nombre });

      for (let vez = 0; vez < VECES; vez++) {
        const respuestas = await Promise.all([alta("Una"), alta("Dos")]);

        expect(respuestas.map(({ error }) => error?.message ?? "guardada").sort()).toEqual(["guardada", "limite_de_fichas"]);
        const fichas = await ana.cliente.from("personas").select("id", { count: "exact", head: true }).eq("arbol_id", arbol);
        expect(fichas.count).toBe(500);
        // Vuelta a 499 para la siguiente
        ejecutarSql("delete from public.personas where arbol_id = :'arbol' and nombre in ('Una', 'Dos');", { arbol });
      }
    },
    60_000,
  );
});

/** Dos peticiones a la vez sobre un árbol recién montado, y lo que queda: una guardada y la otra con `motivo`. */
type Carrera = {
  nombre: string;
  motivo: string;
  personas: Record<string, string>;
  filiaciones: readonly (readonly [progenitor: string, hijo: string])[];
  anadir: readonly (readonly [progenitor: string, hijo: string])[];
  /** En vez de un segundo vínculo, cambia a la vez el nacimiento de alguien. */
  editar?: readonly [quien: string, nacimiento: string];
};

const CARRERAS: readonly Carrera[] = [
  {
    nombre: "dos progenitores a la vez para quien ya tiene uno",
    motivo: "maximo_progenitores",
    personas: { Juan: "", Luis: "", Eva: "", Marta: "" },
    filiaciones: [["Luis", "Juan"]],
    anadir: [["Eva", "Juan"], ["Marta", "Juan"]],
  },
  {
    nombre: "un ciclo cruzado a la vez",
    motivo: "ciclo",
    personas: { Juan: "", Marta: "" },
    filiaciones: [],
    anadir: [["Juan", "Marta"], ["Marta", "Juan"]],
  },
  {
    nombre: "un vínculo y un nacimiento que lo haría imposible",
    motivo: "edad_minima",
    personas: { Luis: "1840", Ana: "1867" },
    filiaciones: [],
    anadir: [["Luis", "Ana"]],
    editar: ["Luis", "1900"],
  },
];

describe("dos operaciones a la vez sobre los progenitores", () => {
  it.each(CARRERAS)(
    "$nombre: se acepta una y se rechaza la otra",
    async ({ motivo, personas, filiaciones, anadir, editar }) => {
      const ana = await cuentaCompleta();

      for (let vez = 0; vez < VECES; vez++) {
        const arbol = arbolDe(ana, "Familia Robles");
        const ids = new Map(Object.entries(personas).map(([nombre, nacimiento]) => [nombre, personaEn(arbol, nombre, nacimiento)]));
        for (const [progenitor, hijo] of filiaciones) progenitorDe(arbol, ids.get(hijo)!, ids.get(progenitor)!);
        const peticiones: PromiseLike<{ error: { message: string } | null }>[] = anadir.map(([progenitor, hijo]) =>
          ana.cliente.from("filiaciones").insert({ arbol_id: arbol, hijo_id: ids.get(hijo)!, progenitor_id: ids.get(progenitor)! }),
        );
        if (editar) peticiones.push(ana.cliente.from("personas").update({ nacimiento: editar[1] }).eq("id", ids.get(editar[0])!));

        const respuestas = await Promise.all(peticiones);

        expect(respuestas.map(({ error }) => error?.message ?? "guardada").sort()).toEqual(["guardada", motivo].sort());
      }
    },
    120_000,
  );
});
