import { describe, expect, it, vi } from "vitest";
import { editarPersona } from "@/features/arbol/application/editar-persona";
import { crearPersona } from "@/features/arbol/application/crear-persona";
import { anadirProgenitor } from "@/features/arbol/application/anadir-progenitor";
import { quitarProgenitor } from "@/features/arbol/application/quitar-progenitor";
import type { ArbolRepository } from "@/features/arbol/application/ports/arbol-repository";
import { createInMemoryArbolRepository, type Almacen } from "@/features/arbol/infrastructure/in-memory-arbol-repository";
import { idDe } from "../../../../utils/persona-id";
import { ARBOL, OTRO_ARBOL, HOY, almacenDe, arbolDe, entrada } from "./datos";

const ARBOL_DE_ANA = arbolDe(["ana", "luis", "eva"]);
const SIN_NOMBRE = entrada({ nombre: "" });

function preparar(cambios: Partial<Almacen> = {}) {
  const almacen = almacenDe(ARBOL_DE_ANA, cambios);
  const repo = createInMemoryArbolRepository(almacen);
  const guardar = vi.spyOn(repo, "guardar");
  const avisar = vi.fn();
  return { almacen, repo, guardar, avisar, puertos: { repo, avisar } };
}

const editarInexistente = (puertos: Parameters<typeof editarPersona>[0], arbolId: typeof ARBOL | null) =>
  editarPersona(puertos)(arbolId, { id: idDe("nadie"), entrada: SIN_NOMBRE, hoy: HOY });

describe("orden de los motivos de rechazo (RF-42)", () => {
  it("un Lector con una ficha que no existe y el nombre vacío: solo puede consultar", async () => {
    const { puertos, guardar } = preparar({ rol: "lector" });

    expect(await editarInexistente(puertos, ARBOL)).toEqual({ ok: false, motivo: "sin_permiso" });
    expect(guardar).not.toHaveBeenCalled();
  });

  it("con un rol desconocido se deniega", async () => {
    const { puertos } = preparar({ rol: null });

    expect(await editarInexistente(puertos, ARBOL)).toEqual({ ok: false, motivo: "sin_permiso" });
  });

  it.each([OTRO_ARBOL, null])("sin ser miembro, o con un id de árbol mal formado (%s): no está disponible", async (arbolId) => {
    const { puertos } = preparar({ rol: "lector" });

    expect(await editarInexistente(puertos, arbolId)).toEqual({ ok: false, motivo: "arbol_no_disponible" });
  });

  it("con un id de árbol mal formado no llega a abrir nada", async () => {
    const { puertos, repo } = preparar();
    const abrir = vi.spyOn(repo, "abrirConParejas");

    await editarInexistente(puertos, null);

    expect(abrir).not.toHaveBeenCalled();
  });

  it("antes de escribir lee el árbol con sus parejas, también si la escritura no es de parejas (plan 004, P7)", async () => {
    const { puertos, repo } = preparar();
    const abrir = vi.spyOn(repo, "abrirConParejas");

    await crearPersona(puertos)(ARBOL, entrada(), { id: idDe("juan"), hoy: HOY });

    expect(abrir).toHaveBeenCalledWith(ARBOL);
  });

  it.each([ARBOL, OTRO_ARBOL, null])("sin sesión va antes que todo (%s)", async (arbolId) => {
    const { puertos } = preparar({ sesion: false, rol: "lector" });

    expect(await editarInexistente(puertos, arbolId)).toEqual({ ok: false, motivo: "sin_sesion" });
  });

  it("con permiso, la ficha que falta va antes que las reglas de los datos", async () => {
    const { puertos } = preparar({ rol: "editor" });

    expect(await editarInexistente(puertos, ARBOL)).toEqual({ ok: false, motivo: "ficha_no_disponible" });
  });
});

describe("un rechazo de la aplicación", () => {
  it("no llega a guardar", async () => {
    const { puertos, guardar, almacen } = preparar();

    await crearPersona(puertos)(ARBOL, SIN_NOMBRE, { id: idDe("juan"), hoy: HOY });
    await anadirProgenitor(puertos)(ARBOL, { hijoId: idDe("ana"), progenitorId: idDe("ana") });

    expect(guardar).not.toHaveBeenCalled();
    expect(almacen.arbol).toBe(ARBOL_DE_ANA);
  });

  it("con el árbol lleno tampoco", async () => {
    const { puertos, guardar, almacen, avisar } = preparar();
    almacen.arbol = arbolDe(Array.from({ length: 500 }, (_, i) => `p${i}`));

    await crearPersona(puertos)(ARBOL, entrada(), { id: idDe("juan"), hoy: HOY });

    expect(guardar).not.toHaveBeenCalled();
    expect(avisar).not.toHaveBeenCalled();
  });
});

/** Como si otra petición se hubiera adelantado: entre abrir y guardar, el árbol ya es otro. */
function conCambioAjeno(repo: ArbolRepository, cambio: () => void): ArbolRepository["guardar"] {
  const guardar = repo.guardar.bind(repo);
  return (arbolId, escritura) => {
    cambio();
    return guardar(arbolId, escritura);
  };
}

const LUIS_DE_ANA = { hijoId: idDe("ana"), progenitorId: idDe("luis") };

describe("Postgres rechaza lo que la aplicación había aceptado (RF-32)", () => {
  it("si la segunda comprobación también rechaza, da su motivo y no avisa", async () => {
    const { repo, avisar, almacen } = preparar();
    const ocupado = arbolDe(["ana", "luis", "eva", "juan", "sara"],
      { hijoId: idDe("ana"), progenitorId: idDe("eva") }, { hijoId: idDe("ana"), progenitorId: idDe("juan") });
    let cambiosAjenos = 0;
    const guardar = conCambioAjeno(repo, () => {
      cambiosAjenos += 1;
      almacen.arbol = ocupado;
    });

    const resultado = await anadirProgenitor({ repo: { ...repo, guardar }, avisar })(ARBOL, LUIS_DE_ANA);

    expect(resultado).toEqual({ ok: false, motivo: "maximo_progenitores" });
    expect(avisar).not.toHaveBeenCalled();
    expect(cambiosAjenos).toBe(1);
    expect(almacen.arbol).toBe(ocupado);
  });

  it("si mientras tanto pierde el permiso, informa de ello", async () => {
    const { repo, avisar, almacen } = preparar();
    const guardar: ArbolRepository["guardar"] = async () => {
      almacen.rol = "lector";
      return { motivo: "sin_permiso" };
    };

    const resultado = await anadirProgenitor({ repo: { ...repo, guardar }, avisar })(ARBOL, LUIS_DE_ANA);

    expect(resultado).toEqual({ ok: false, motivo: "sin_permiso" });
    expect(avisar).not.toHaveBeenCalled();
  });
});

/** Un repositorio cuyo guardado rechaza siempre, aunque al volver a leer todo siga en orden. */
function enDesacuerdo(rechazo: object) {
  const preparado = preparar();
  const guardar = vi.fn().mockResolvedValue(rechazo);
  const puertos = { repo: { ...preparado.repo, guardar }, avisar: preparado.avisar };
  return { ...preparado, guardar, puertos };
}

describe("desacuerdo entre las dos capas (RF-32)", () => {
  it("da el mensaje de la regla, avisa una vez y no repite el guardado", async () => {
    const { puertos, guardar, avisar } = enDesacuerdo({ motivo: "maximo_progenitores" });

    const resultado = await anadirProgenitor(puertos)(ARBOL, LUIS_DE_ANA);

    expect(resultado).toEqual({ ok: false, motivo: "maximo_progenitores" });
    expect(guardar).toHaveBeenCalledTimes(1);
    expect(avisar.mock.calls).toEqual([[expect.objectContaining({ name: "BusinessError", code: "arbol.desacuerdo", message: "maximo_progenitores" })]]);
  });

  it("un rechazo por permiso que la aplicación no ve también es un desacuerdo", async () => {
    const { puertos, avisar } = enDesacuerdo({ motivo: "sin_permiso" });

    expect(await anadirProgenitor(puertos)(ARBOL, LUIS_DE_ANA)).toEqual({ ok: false, motivo: "sin_permiso" });
    expect(avisar).toHaveBeenCalledTimes(1);
  });

  it("de un campo, avisa con el campo y el error", async () => {
    const errores = { nacimiento: "futura" } as const;
    const { puertos, avisar } = enDesacuerdo({ motivo: "datos_no_validos", errores });

    const resultado = await crearPersona(puertos)(ARBOL, entrada(), { id: idDe("juan"), hoy: HOY });

    expect(resultado).toEqual({ ok: false, motivo: "datos_no_validos", errores });
    expect(avisar).toHaveBeenCalledWith(expect.objectContaining({ message: "nacimiento.futura" }));
  });

  it("los 12 años al editar nombran a las dos personas", async () => {
    const { puertos } = enDesacuerdo({ motivo: "edad_minima", vinculo: LUIS_DE_ANA });

    const resultado = await editarPersona(puertos)(ARBOL, { id: idDe("ana"), entrada: entrada(), hoy: HOY });

    expect(resultado).toEqual({
      ok: false,
      motivo: "datos_no_validos",
      errores: {},
      vinculo: { progenitor: { nombre: "luis", apellidos: "" }, hijo: { nombre: "ana", apellidos: "" } },
    });
  });

  it("al quitar, el rechazo pasa tal cual", async () => {
    const { puertos, almacen } = enDesacuerdo({ motivo: "ficha_no_disponible" });
    almacen.arbol = arbolDe(["ana", "luis"], LUIS_DE_ANA);

    expect(await quitarProgenitor(puertos)(ARBOL, LUIS_DE_ANA)).toEqual({ ok: false, motivo: "ficha_no_disponible" });
  });

  it("al editar, los demás rechazos pasan tal cual", async () => {
    const { puertos } = enDesacuerdo({ motivo: "ficha_no_disponible" });

    const resultado = await editarPersona(puertos)(ARBOL, { id: idDe("ana"), entrada: entrada(), hoy: HOY });

    expect(resultado).toEqual({ ok: false, motivo: "ficha_no_disponible" });
  });
});
