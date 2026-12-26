import { test } from "./fixtures";

test.describe("Portada", () => {
  test("carga el contenido principal", async ({ homePage }) => {
    await homePage.open();
    await homePage.shouldBeLoaded();
  });
});
