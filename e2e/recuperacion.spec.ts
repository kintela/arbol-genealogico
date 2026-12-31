import type { Browser } from "@playwright/test";
import { envejecerEnvio } from "../test/integration/soporte/cuentas";
import { CONTRASENA, emailNuevo, enlacePara } from "./correo";
import { expect, test } from "./fixtures";
import { ArbolesPage } from "./pages/ArbolesPage";
import { ArbolPage } from "./pages/ArbolPage";
import { CuentaPage } from "./pages/CuentaPage";

const NUEVA = "encina-1901";
/** Los correos a una misma cuenta se separan al menos 1 minuto (003/RF-3): se envejece el anterior. */
const MINUTOS_DESDE_EL_ULTIMO = 2;

/** Un navegador sin nada en común con el del test: ni cookies ni historial. */
async function otroNavegador(browser: Browser) {
  const contexto = await browser.newContext();
  const page = await contexto.newPage();
  return { contexto, page, cuenta: new CuentaPage(page) };
}

test.describe("Recuperar la contraseña", () => {
  test("la cambia en otro navegador, conserva su árbol y el primero tiene que volver a entrar", async ({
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
    envejecerEnvio(email, MINUTOS_DESDE_EL_ULTIMO);

    const otro = await otroNavegador(browser);
    await otro.cuenta.pedirRecuperacionDesdeElInicioDeSesion(email);
    const enlace = await enlacePara(email, 2);

    // Abrirlo y cerrarlo no lo gasta, y la contraseña de siempre sigue sirviendo
    await otro.cuenta.abrirEnlaceDeRecuperacion(enlace);
    await otro.page.close();
    const pestana = await otro.contexto.newPage();
    const cuenta = new CuentaPage(pestana);
    await pestana.goto("/entrar");
    await cuenta.entrar(email);
    await expect(pestana.getByRole("heading", { level: 1, name: "Mis árboles" })).toBeVisible();

    await cuenta.abrirEnlaceDeRecuperacion(enlace);
    await cuenta.elegirContrasena(NUEVA);
    await pestana.getByRole("link", { name: "Familia Robles" }).click();
    await expect(new ArbolPage(pestana).persona("Juan Robles")).toBeVisible();

    await cuenta.cerrarSesion();
    await cuenta.entrar(email, CONTRASENA);
    await cuenta.shouldRechazarLaContrasena();
    await cuenta.entrar(email, NUEVA);
    await expect(pestana.getByRole("heading", { level: 1, name: "Mis árboles" })).toBeVisible();

    await page.reload();
    await expect(new CuentaPage(page).entrada).toBeVisible();
    await expect(page.getByText("Juan Robles")).toBeHidden();

    envejecerEnvio(email, MINUTOS_DESDE_EL_ULTIMO);
    await cuenta.abrirEnlaceQueNoSirve(enlace);
    await cuenta.pedirOtroEnlace(email);
    await cuenta.abrirEnlaceDeRecuperacion(await enlacePara(email, 3));
    await otro.contexto.close();
  });

  test("con la sesión de Luis abierta, Ana cambia la suya y queda dentro, y Luis sigue en su otro navegador", async ({
    page,
    browser,
    cuenta: luis,
    arbolesPage,
    cuentaPage,
  }) => {
    await arbolesPage.crear("Familia Robles");
    const otroDeLuis = await otroNavegador(browser);
    await otroDeLuis.page.goto("/entrar");
    await otroDeLuis.cuenta.entrar(luis);
    await expect(otroDeLuis.page.getByRole("link", { name: "Familia Robles" })).toBeVisible();

    const deAna = await otroNavegador(browser);
    const ana = await deAna.cuenta.crearCuenta();
    await new ArbolesPage(deAna.page).crear("Familia Encina");
    await deAna.contexto.close();
    envejecerEnvio(ana, MINUTOS_DESDE_EL_ULTIMO);

    await cuentaPage.pedirRecuperacion(ana);
    await cuentaPage.abrirEnlaceDeRecuperacion(await enlacePara(ana, 2));
    await cuentaPage.elegirContrasena(NUEVA);

    await expect(page.getByRole("link", { name: "Familia Encina" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Familia Robles" })).toHaveCount(0);
    await otroDeLuis.page.reload();
    await expect(otroDeLuis.page.getByRole("link", { name: "Familia Robles" })).toBeVisible();
    await otroDeLuis.contexto.close();
  });

  test("quien no terminó el registro pide recuperar la contraseña y lo termina", async ({ page, cuentaPage }) => {
    const email = emailNuevo();
    await cuentaPage.pedirRegistro(email);
    // El envío va después de responder: se espera a que llegue antes de envejecerlo.
    await enlacePara(email);
    envejecerEnvio(email, MINUTOS_DESDE_EL_ULTIMO);

    await cuentaPage.pedirRecuperacion(email);
    await cuentaPage.abrirEnlace(await enlacePara(email, 2));
    await cuentaPage.elegirContrasena();

    await expect(page.getByRole("link", { name: "Crear árbol" })).toBeVisible();
  });
});
