import { expect, test } from "./fixtures";

test.describe("Portada", () => {
  test("muestra la lista, la advertencia y el enlace para crear una ficha", async ({ homePage }) => {
    await homePage.open();
    await homePage.shouldBeLoaded();
    await homePage.shouldShowWarning();
    await expect(homePage.enlaceCrear).toHaveAttribute("href", "/personas/nueva");
  });
});
