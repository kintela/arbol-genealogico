import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSupabaseArbolRepository } from "@/features/arbol/infrastructure/supabase-arbol-repository";
import { anadirPareja, avisarDesacuerdo, cambiarPareja, quitarPareja, crearPersona, listarPersonas, listarArboles, crearArbol, renombrarArbol } from "@/features/arbol/composition";
import { leerArbolId } from "@/features/arbol/domain/arbol-id";
import { createSupabaseMisArbolesRepository } from "@/features/arbol/infrastructure/supabase-mis-arboles-repository";
import { createClient } from "@/lib/supabase/server";
import { BusinessError } from "@/shared/observability/errors";
import { reportError } from "@/shared/observability/report";
import { trackBusinessMetric } from "@/shared/observability/track";

vi.mock("next/cache", () => ({ io: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/features/arbol/infrastructure/supabase-mis-arboles-repository");
vi.mock("@/features/arbol/infrastructure/supabase-arbol-repository");
vi.mock("@/shared/observability/report");
vi.mock("@/shared/observability/track");

afterEach(() => {
  vi.restoreAllMocks();
});

const ARBOL_PEDIDO = leerArbolId("00000000-0000-4000-8000-000000000009")!;

describe("crearPersona con un id generado que no es un UUID", () => {
  it("es un fallo nuestro y no se calla", async () => {
    vi.spyOn(crypto, "randomUUID").mockReturnValue("roto" as ReturnType<typeof crypto.randomUUID>);

    const alta = async () => crearPersona(ARBOL_PEDIDO, { nombre: "Ana", apellidos: "", nacimiento: "", defuncion: "" });

    await expect(alta()).rejects.toMatchObject({ name: "BusinessError", code: "arbol.datos_corruptos" });
  });
});

describe("avisarDesacuerdo (RF-32)", () => {
  it("reporta el error y cuenta el motivo", () => {
    const error = new BusinessError("arbol.desacuerdo", "ciclo");

    avisarDesacuerdo(error);

    expect(reportError).toHaveBeenCalledWith(error, { feature: "arbol" });
    expect(trackBusinessMetric).toHaveBeenCalledWith("arbol.desacuerdo", 1, { motivo: "ciclo" });
  });
});

describe("las fichas, con la sesión de cada petición (RF-19)", () => {
  it("lee con un repositorio creado sobre el cliente de la petición", async () => {
    const cliente = {} as Awaited<ReturnType<typeof createClient>>;
    vi.mocked(createClient).mockResolvedValue(cliente);
    const repo = { haySesion: vi.fn(), abrir: vi.fn().mockResolvedValue("arbol_no_disponible"), abrirConParejas: vi.fn(), guardar: vi.fn() };
    vi.mocked(createSupabaseArbolRepository).mockReturnValue(repo);

    await expect(listarPersonas(ARBOL_PEDIDO)).resolves.toEqual({ ok: false, motivo: "arbol_no_disponible" });

    expect(createSupabaseArbolRepository).toHaveBeenCalledWith(cliente);
    // Una sesión anulada no se borra aquí: repintaría la pantalla y se perdería lo escrito (RF-48)
    expect(createClient).toHaveBeenCalledWith({ conservarSesion: true });
    expect(repo.abrir).toHaveBeenCalledWith(ARBOL_PEDIDO);
  });
});

describe("«Mis árboles», con la sesión de cada petición", () => {
  const repo = { listar: vi.fn(), crear: vi.fn() };

  beforeEach(() => {
    vi.mocked(createClient).mockResolvedValue({} as Awaited<ReturnType<typeof createClient>>);
    vi.mocked(createSupabaseMisArbolesRepository).mockReturnValue(repo);
    repo.listar.mockResolvedValue({ arboles: [], limite: 1 });
  });

  it("lista con un repositorio creado sobre el cliente de la petición", async () => {
    await expect(listarArboles()).resolves.toEqual({ ok: true, arboles: [], puedeCrear: true });
    expect(createSupabaseMisArbolesRepository).toHaveBeenCalledWith(await createClient());
  });
});

describe("crear árbol, con la sesión de cada petición", () => {
  it("guarda el nombre validado con el repositorio de la petición", async () => {
    const id = leerArbolId("00000000-0000-4000-8000-000000000009")!;
    const repo = { listar: vi.fn().mockResolvedValue({ arboles: [], limite: 1 }), crear: vi.fn().mockResolvedValue({ id }) };
    vi.mocked(createSupabaseMisArbolesRepository).mockReturnValue(repo);

    await expect(crearArbol("  Familia Mar ")).resolves.toEqual({ ok: true, id });

    expect(repo.crear).toHaveBeenCalledWith("Familia Mar");
  });
});

describe("cambiar el nombre, con la sesión de cada petición (RF-38)", () => {
  it("guarda el nombre validado en el árbol pedido", async () => {
    const abierto = { nombre: "Familia Roblez", rol: "propietario", arbol: { personas: [], filiaciones: [] } };
    const repo = { haySesion: vi.fn(), abrir: vi.fn(), abrirConParejas: vi.fn().mockResolvedValue(abierto), guardar: vi.fn().mockResolvedValue(null) };
    vi.mocked(createSupabaseArbolRepository).mockReturnValue(repo);

    await expect(renombrarArbol(ARBOL_PEDIDO, " Familia Robles ")).resolves.toEqual({ ok: true });

    expect(repo.guardar).toHaveBeenCalledWith(ARBOL_PEDIDO, { tipo: "renombrar", dato: "Familia Robles" });
  });
});

describe("añadir pareja, con la sesión de cada petición", () => {
  it("decide con la fecha de hoy sobre el árbol leído con sus parejas", async () => {
    vi.mocked(createClient).mockResolvedValue({} as Awaited<ReturnType<typeof createClient>>);
    const abrirConParejas = vi.fn().mockResolvedValue("arbol_no_disponible");
    const repo = { haySesion: vi.fn(), abrir: vi.fn(), abrirConParejas, guardar: vi.fn() };
    vi.mocked(createSupabaseArbolRepository).mockReturnValue(repo);
    const pedido = { personaId: null, elegidaId: undefined, entrada: { tipo: "", inicio: "", fin: "" } };

    await expect(anadirPareja(ARBOL_PEDIDO, pedido)).resolves.toEqual({ ok: false, motivo: "arbol_no_disponible" });

    expect(abrirConParejas).toHaveBeenCalledWith(ARBOL_PEDIDO);
  });
});

describe("cambiar una pareja, con la sesión de cada petición", () => {
  it("decide con la fecha de hoy sobre el árbol leído con sus parejas", async () => {
    vi.mocked(createClient).mockResolvedValue({} as Awaited<ReturnType<typeof createClient>>);
    const abrirConParejas = vi.fn().mockResolvedValue("arbol_no_disponible");
    const repo = { haySesion: vi.fn(), abrir: vi.fn(), abrirConParejas, guardar: vi.fn() };
    vi.mocked(createSupabaseArbolRepository).mockReturnValue(repo);
    const pedido = { personaId: null, parejaId: null, entrada: { tipo: "", inicio: "", fin: "" } };

    await expect(cambiarPareja(ARBOL_PEDIDO, pedido)).resolves.toEqual({ ok: false, motivo: "arbol_no_disponible" });

    expect(abrirConParejas).toHaveBeenCalledWith(ARBOL_PEDIDO);
  });
});

describe("quitar una pareja, con la sesión de cada petición", () => {
  it("decide sobre el árbol leído con sus parejas", async () => {
    vi.mocked(createClient).mockResolvedValue({} as Awaited<ReturnType<typeof createClient>>);
    const abrirConParejas = vi.fn().mockResolvedValue("arbol_no_disponible");
    const repo = { haySesion: vi.fn(), abrir: vi.fn(), abrirConParejas, guardar: vi.fn() };
    vi.mocked(createSupabaseArbolRepository).mockReturnValue(repo);
    const retirada = { personaId: null, parejaId: null, otraId: null };

    await expect(quitarPareja(ARBOL_PEDIDO, retirada)).resolves.toEqual({ ok: false, motivo: "arbol_no_disponible" });

    expect(abrirConParejas).toHaveBeenCalledWith(ARBOL_PEDIDO);
  });
});
