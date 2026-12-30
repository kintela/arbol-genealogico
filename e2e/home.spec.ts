import { expect, test } from "./fixtures";

test.describe("Portada", () => {
  test("sin sesión muestra el inicio de sesión, el aviso y el acceso al registro", async ({
    page,
    homePage,
    cuentaPage,
  }) => {
    await homePage.open();

    await expect(cuentaPage.entrada).toBeVisible();
    await homePage.shouldShowWarning();
    await expect(page.getByRole("link", { name: "Crear una cuenta" })).toHaveAttribute("href", "/registro");
  });

  test("con sesión muestra «Mis árboles»", async ({ page, homePage, cuentaPage }) => {
    await cuentaPage.crearCuenta();
    await homePage.open();

    await expect(page).toHaveURL(/\/arboles$/);
    await expect(page.getByRole("heading", { level: 1, name: "Mis árboles" })).toBeVisible();
    await homePage.shouldShowWarning();
  });
});
