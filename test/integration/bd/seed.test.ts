// Las cuentas de seed.sql, tal como las usará quien pruebe en local: entran y cada una ve el árbol con su rol.
import { describe, expect, it } from "vitest";
import { clienteNuevo } from "../soporte/cuentas";

// La de las cuentas ficticias, escrita a la vista en seed.sql
const FRASE_DE_SEED = "robles-1867";

async function entrar(email: string) {
  const cliente = clienteNuevo();
  const { error } = await cliente.auth.signInWithPassword({ email, password: FRASE_DE_SEED });
  if (error) throw error;
  return cliente;
}

describe("seed.sql", () => {
  it.each([
    ["ana.prueba@example.com", "propietario"],
    ["eva.prueba@example.com", "editor"],
    ["luis.prueba@example.com", "lector"],
  ])("%s es una cuenta completa que ve «Familia Robles» como %s", async (email, rol) => {
    const cliente = await entrar(email);

    expect((await cliente.rpc("mi_cuenta_completa")).data).toBe(true);
    const { data } = await cliente.from("arboles").select("nombre, miembros(rol), personas(nombre), filiaciones(hijo_id), parejas(tipo, inicio)");
    expect(data).toMatchObject([{ nombre: "Familia Robles", miembros: [{ rol }] }]);
    expect(data![0]!.personas).toHaveLength(3);
    expect(data![0]!.filiaciones).toHaveLength(1);
    expect(data![0]!.parejas).toEqual([{ tipo: "casados", inicio: "1866-05" }]);
  });
});
