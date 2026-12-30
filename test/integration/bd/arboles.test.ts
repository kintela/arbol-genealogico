// Crear árbol: límite y nombre válido (plan 002: P14 y P18).
import { describe, expect, it, onTestFinished } from "vitest";
import { arbolDe, cuentaCompleta, cuentaNueva, hacerMiembro, type Cuenta } from "../soporte/arboles";
import { clienteNuevo } from "../soporte/cuentas";
import { ejecutarSql } from "../soporte/sql";

const crearArbol = (cuenta: Cuenta, nombre: string) => cuenta.cliente.rpc("crear_arbol", { nombre });

async function arbolesDe(cuenta: Cuenta) {
  const { data } = await cuenta.cliente.from("arboles").select("id, nombre, miembros(rol)").order("creado_en");
  return data!;
}

describe("crear un árbol", () => {
  it("lo crea vacío y con quien lo pide como Propietario", async () => {
    const luis = await cuentaCompleta();

    const { data: id, error } = await crearArbol(luis, "Familia Mar");

    expect(error).toBeNull();
    expect(await arbolesDe(luis)).toEqual([{ id, nombre: "Familia Mar", miembros: [{ rol: "propietario" }] }]);
    expect((await luis.cliente.from("personas").select("id").eq("arbol_id", id)).data).toEqual([]);
  });

  it.each([1, 100])("admite un nombre de %i caracteres", async (largo) => {
    const luis = await cuentaCompleta();

    expect((await crearArbol(luis, "ñ".repeat(largo))).error).toBeNull();
    expect(await arbolesDe(luis)).toHaveLength(1);
  });

  it.each([
    [0, "nombre.obligatorio"],
    [101, "nombre.demasiado_largo"],
  ])("rechaza un nombre de %i caracteres sin guardar nada", async (largo, motivo) => {
    const luis = await cuentaCompleta();

    const { error } = await crearArbol(luis, "ñ".repeat(largo));

    expect(error?.message).toBe(motivo);
    expect(await arbolesDe(luis)).toEqual([]);
  });

  it.each([
    ["", "nombre.obligatorio"],
    ["a".repeat(101), "nombre.demasiado_largo"],
  ])("el Propietario tampoco lo cambia directamente por uno no válido (%#)", async (nombre, motivo) => {
    const ana = await cuentaCompleta();
    const { data: id } = await crearArbol(ana, "Familia Robles");

    const { error } = await ana.cliente.from("arboles").update({ nombre }).eq("id", id);

    expect(error?.message).toBe(motivo);
    expect(await arbolesDe(ana)).toMatchObject([{ nombre: "Familia Robles" }]);
  });

  // RF-52: el ejemplo de la spec y, además, todo lo que recorta JavaScript.
  const ESPACIOS = Array.from({ length: 0x10000 }, (_, codigo) => String.fromCharCode(codigo))
    .filter((caracter) => caracter.trim() === "")
    .join("");

  it.each([
    ["un tabulador y un espacio de no separación", "\tFamilia Mar\u00a0"],
    ["cualquier espacio en blanco", `${ESPACIOS}Familia Mar${ESPACIOS}`],
  ])("recorta %s de los extremos", async (_, nombre) => {
    const luis = await cuentaCompleta();

    expect((await crearArbol(luis, nombre)).error).toBeNull();
    expect(await arbolesDe(luis)).toMatchObject([{ nombre: "Familia Mar" }]);
  });

  it("un nombre de solo espacios está vacío", async () => {
    const luis = await cuentaCompleta();

    expect((await crearArbol(luis, "   ")).error?.message).toBe("nombre.obligatorio");
  });
});

const AL_LIMITE = "limite_de_arboles";

describe("quién puede crear", () => {
  it("una cuenta pendiente no", async () => {
    const pendiente = await cuentaNueva();

    const { error } = await crearArbol(pendiente, "Familia Mar");

    expect(error?.message).toBe("cuenta_pendiente");
    expect(await arbolesDe(pendiente)).toEqual([]);
  });

  it("sin sesión, tampoco", async () => {
    const { error } = await clienteNuevo().rpc("crear_arbol", { nombre: "Familia Mar" });

    expect(error?.code).toBe("42501");
  });
});

describe("el límite de árboles propios", () => {
  it("rechaza el segundo sin cambiar nada", async () => {
    const ana = await cuentaCompleta();
    await crearArbol(ana, "Familia Robles");

    const { error } = await crearArbol(ana, "Otra");

    expect(error?.message).toBe(AL_LIMITE);
    expect(await arbolesDe(ana)).toMatchObject([{ nombre: "Familia Robles" }]);
  });

  it("no cuenta los árboles en los que solo es Lector o Editor", async () => {
    const [ana, pedro, luis] = await Promise.all([cuentaCompleta(), cuentaCompleta(), cuentaCompleta()]);
    hacerMiembro(arbolDe(ana, "Familia Robles"), luis, "lector");
    hacerMiembro(arbolDe(pedro, "Familia Sol"), luis, "editor");

    expect((await crearArbol(luis, "Familia Mar")).error).toBeNull();
    expect(await arbolesDe(luis)).toHaveLength(3);
  });

  // El caso de la spec: con 2, Ana crea «Otra»; al volver a 1 conserva los dos y no crea más.
  it("es un valor configurable, y bajarlo no toca los árboles que ya hay", async () => {
    const ana = await cuentaCompleta();
    await crearArbol(ana, "Familia Robles");
    onTestFinished(() => ponerLimite(1));

    ponerLimite(2);
    expect((await ana.cliente.rpc("limite_arboles_propios")).data).toBe(2);
    expect((await crearArbol(ana, "Otra")).error).toBeNull();

    ponerLimite(1);
    expect((await crearArbol(ana, "Una más")).error?.message).toBe(AL_LIMITE);
    expect(await arbolesDe(ana)).toMatchObject([{ nombre: "Familia Robles" }, { nombre: "Otra" }]);
  });
});

describe("dos peticiones a la vez", () => {
  const VECES = 20;

  it(
    "crean un solo árbol",
    async () => {
      for (let vez = 0; vez < VECES; vez++) {
        const luis = await cuentaCompleta();

        const respuestas = await Promise.all([crearArbol(luis, "Uno"), crearArbol(luis, "Dos")]);

        expect(respuestas.map(({ error }) => error?.message ?? "creado").sort()).toEqual(["creado", AL_LIMITE]);
        expect(await arbolesDe(luis)).toHaveLength(1);
      }
    },
    60_000,
  );
});

function ponerLimite(limite: number): void {
  ejecutarSql("update privado.ajustes set limite_arboles_propios = :'limite';", { limite: String(limite) });
}
