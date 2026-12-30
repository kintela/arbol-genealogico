import { expect, test } from "../fixtures";

// Regresión visual: la 1.ª ejecución guarda la imagen de referencia (baseline) en e2e/__screenshots__/.
// Se captura el formulario vacío de un árbol recién creado: no depende de lo que hayan hecho otros tests.
test.describe("Formulario de ficha (visual)", () => {
  for (const viewport of [
    { name: "desktop", width: 1280, height: 720 },
    { name: "mobile", width: 375, height: 667 },
  ]) {
    test(`sin cambios visuales en ${viewport.name}`, async ({ arbol, formularioPage, page }) => {
      await page.setViewportSize(viewport);
      await formularioPage.open(arbol);
      // Llega aparte, en streaming: sin esperarlo, la captura puede salir sin él
      await expect(page.getByRole("button", { name: "Cerrar sesión" })).toBeVisible();
      // caret "initial": por defecto Playwright añade style a los inputs al capturar y, si aún no hay
      // hidratación, Next avisa de un desajuste y su indicador «1 Issue» sale en la captura.
      await expect(page).toHaveScreenshot(`formulario-${viewport.name}.png`, { fullPage: true, caret: "initial" });
    });
  }
});
