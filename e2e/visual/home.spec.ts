import { expect, test } from "../fixtures";

// Regresión visual: la 1.ª ejecución guarda la imagen de referencia (baseline) en e2e/__screenshots__/.
test.describe("Portada (visual)", () => {
  for (const viewport of [
    { name: "desktop", width: 1280, height: 720 },
    { name: "mobile", width: 375, height: 667 },
  ]) {
    test(`sin cambios visuales en ${viewport.name}`, async ({ homePage, page }) => {
      await page.setViewportSize(viewport);
      await homePage.open();
      await homePage.shouldBeLoaded();
      await expect(page).toHaveScreenshot(`home-${viewport.name}.png`, { fullPage: true });
    });
  }
});
