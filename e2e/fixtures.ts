import { expect, test as base } from "@playwright/test";
import { ArbolesPage } from "./pages/ArbolesPage";
import { ArbolPage } from "./pages/ArbolPage";
import { CuentaPage } from "./pages/CuentaPage";
import { FichaPage } from "./pages/FichaPage";
import { FormularioPersonaPage } from "./pages/FormularioPersonaPage";
import { HomePage } from "./pages/HomePage";

// Los tests reciben los Page Objects ya creados: test("...", async ({ homePage }) => ...)
type Pages = {
  homePage: HomePage;
  cuentaPage: CuentaPage;
  arbolesPage: ArbolesPage;
  arbolPage: ArbolPage;
  formularioPage: FormularioPersonaPage;
  fichaPage: FichaPage;
};

type Datos = {
  /** El email de una cuenta nueva, con su sesión iniciada en `page`. */
  cuenta: string;
  /** La ruta de un árbol nuevo y vacío de esa cuenta. */
  arbol: string;
};

export const test = base.extend<Pages & Datos>({
  homePage: async ({ page }, provide) => {
    await provide(new HomePage(page)); // "provide" y no "use": ESLint lo confundiría con un hook de React
  },
  cuentaPage: async ({ page }, provide) => {
    await provide(new CuentaPage(page));
  },
  arbolesPage: async ({ page }, provide) => {
    await provide(new ArbolesPage(page));
  },
  arbolPage: async ({ page }, provide) => {
    await provide(new ArbolPage(page));
  },
  formularioPage: async ({ page }, provide) => {
    await provide(new FormularioPersonaPage(page));
  },
  fichaPage: async ({ page }, provide) => {
    await provide(new FichaPage(page));
  },
  cuenta: async ({ cuentaPage }, provide) => {
    await provide(await cuentaPage.crearCuenta());
  },
  arbol: async ({ cuenta, arbolesPage }, provide) => {
    expect(cuenta, "el árbol se crea con la sesión de esa cuenta").toContain("@");
    await provide(await arbolesPage.crear("Familia Robles"));
  },
});

export { expect } from "@playwright/test";
