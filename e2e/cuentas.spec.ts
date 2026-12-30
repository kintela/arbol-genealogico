import type { Browser } from "@playwright/test";
import { emailNuevo, enlacePara } from "./correo";
import { expect, test } from "./fixtures";
import { ArbolesPage } from "./pages/ArbolesPage";
import { ArbolPage } from "./pages/ArbolPage";
import { CuentaPage } from "./pages/CuentaPage";
import { FichaPage } from "./pages/FichaPage";
import { FormularioPersonaPage } from "./pages/FormularioPersonaPage";
import { HomePage } from "./pages/HomePage";

/** Un navegador sin nada en común con el del test: ni cookies ni historial. */
async function otroNavegador(browser: Browser) {
  const contexto = await browser.newContext();
  return { contexto, page: await contexto.newPage() };
}

test.describe("Cuentas", () => {
  test("se registra, termina en otro navegador, crea un árbol y lo que guarda sigue al recargar", async ({
    page,
    browser,
    homePage,
    cuentaPage,
  }) => {
    const email = emailNuevo();
    await cuentaPage.pedirRegistro(email);
    await homePage.shouldShowWarning();
    const enlace = await enlacePara(email);

    // Abrirlo y cerrarlo no lo gasta
    await cuentaPage.abrirEnlace(enlace);
    await homePage.shouldShowWarning();
    await page.close();

    const otro = await otroNavegador(browser);
    const cuenta = new CuentaPage(otro.page);
    const portada = new HomePage(otro.page);
    const formulario = new FormularioPersonaPage(otro.page);
    const ficha = new FichaPage(otro.page);
    await cuenta.abrirEnlace(enlace);
    await cuenta.elegirContrasena();
    await portada.shouldShowWarning();

    const arbol = await new ArbolesPage(otro.page).crear("Familia Robles");
    await portada.shouldShowWarning();
    for (const nombre of ["Juan", "Marta"]) {
      await formulario.open(arbol);
      await formulario.rellenar({ nombre, apellidos: "Robles" });
      await formulario.guardar();
      await ficha.shouldShow(`${nombre} Robles`);
    }
    await ficha.anadirProgenitor("Juan Robles");
    await expect(ficha.progenitores).toContainText("Juan Robles");
    await otro.page.reload();

    await ficha.shouldShow("Marta Robles");
    await expect(ficha.progenitores).toContainText("Juan Robles");
    await otro.contexto.close();
  });

  test("entra volviendo a la ficha pedida y al salir no se ve nada, pero el otro dispositivo sigue dentro", async ({
    page,
    browser,
    cuenta: email,
    arbolesPage,
    formularioPage,
    fichaPage,
  }) => {
    const arbol = await arbolesPage.crear("Familia Robles");
    await formularioPage.open(arbol);
    await formularioPage.rellenar({ nombre: "Juan", apellidos: "Robles" });
    await formularioPage.guardar();
    await fichaPage.shouldShow("Juan Robles");
    const direccion = page.url();

    const otro = await otroNavegador(browser);
    const cuenta = new CuentaPage(otro.page);
    const ficha = new FichaPage(otro.page);
    await otro.page.goto(direccion);
    await cuenta.entrar(email);
    await ficha.shouldShow("Juan Robles");
    await expect(otro.page).toHaveURL(direccion);

    await cuenta.cerrarSesion();
    await otro.page.goBack();

    await expect(cuenta.entrada).toBeVisible();
    await expect(otro.page.getByText("Juan Robles")).toBeHidden();
    await otro.contexto.close();
    await page.reload();
    await fichaPage.shouldShow("Juan Robles");
  });

  test("con la sesión cerrada en otra pestaña no pierde lo escrito y lo guarda tras volver a entrar", async ({
    page,
    context,
    cuenta: email,
    arbol,
    arbolPage,
    formularioPage,
    fichaPage,
  }) => {
    await formularioPage.open(arbol);
    await formularioPage.rellenar({ nombre: "Juan", apellidos: "Robles" });
    await formularioPage.guardar();
    await fichaPage.shouldShow("Juan Robles");
    await fichaPage.editar();
    await expect(formularioPage.campo("nombre")).toHaveValue("Juan");

    const pestana = await context.newPage();
    await pestana.goto(arbol);
    await new ArbolPage(pestana).shouldBeLoaded();
    await new CuentaPage(pestana).cerrarSesion();
    await pestana.close();

    await formularioPage.rellenar({ nombre: "Juana" });
    await formularioPage.guardar();

    await expect(fichaPage.alerta("Tu sesión se ha cerrado y no se ha guardado nada.")).toBeVisible();
    await expect(formularioPage.campo("nombre")).toHaveValue("Juana");

    const nueva = page.waitForEvent("popup");
    await page.getByRole("link", { name: "Iniciar sesión en otra pestaña" }).click();
    const entrada = await nueva;
    await new CuentaPage(entrada).entrar(email);
    await expect(entrada.getByRole("heading", { level: 1, name: "Mis árboles" })).toBeVisible();
    await entrada.close();

    // No se había guardado nada: el nombre cambia solo con el segundo envío
    await formularioPage.guardar();
    await fichaPage.shouldShow("Juana Robles");
    await fichaPage.volverALaLista();
    await expect(arbolPage.persona("Juana Robles")).toBeVisible();
  });
});
