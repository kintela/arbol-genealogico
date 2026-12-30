import { randomUUID } from "node:crypto";
import { expect, test } from "./fixtures";
import { CuentaPage } from "./pages/CuentaPage";

test.describe("Aislamiento entre familias", () => {
  test("de un árbol ajeno se responde lo mismo que de uno que no existe", async ({
    page,
    browser,
    arbol,
    formularioPage,
    fichaPage,
  }) => {
    await formularioPage.open(arbol);
    await formularioPage.rellenar({ nombre: "Juan", apellidos: "Robles" });
    await formularioPage.guardar();
    await fichaPage.shouldShow("Juan Robles");
    const ficha = new URL(page.url()).pathname;

    const contexto = await browser.newContext();
    const ajena = await contexto.newPage();
    await new CuentaPage(ajena).crearCuenta();
    const contenido = ajena.getByRole("main");
    const inexistente = `/arboles/${randomUUID()}`;
    await ajena.goto(inexistente);
    await expect(contenido.getByRole("alert")).toHaveText("Este árbol no está disponible.");
    const respuesta = await contenido.innerText();

    const rutas = [arbol, ficha, `${ficha}/editar`, `${arbol}/personas/nueva`, `${arbol}/nombre`];
    for (const ruta of rutas) {
      await ajena.goto(ruta);
      await expect(contenido.getByRole("alert")).toHaveText("Este árbol no está disponible.");
      expect(await contenido.innerText()).toBe(respuesta);
      await expect(ajena.getByText(/Familia Robles|Juan/)).toHaveCount(0);
    }
    await contexto.close();
  });
});
