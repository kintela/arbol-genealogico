import { test as base } from "@playwright/test";
import { FichaPage } from "./pages/FichaPage";
import { FormularioPersonaPage } from "./pages/FormularioPersonaPage";
import { HomePage } from "./pages/HomePage";

// Los tests reciben los Page Objects ya creados: test("...", async ({ homePage }) => ...)
type Pages = { homePage: HomePage; formularioPage: FormularioPersonaPage; fichaPage: FichaPage };

export const test = base.extend<Pages>({
  homePage: async ({ page }, provide) => {
    await provide(new HomePage(page)); // "provide" y no "use": ESLint lo confundiría con un hook de React
  },
  formularioPage: async ({ page }, provide) => {
    await provide(new FormularioPersonaPage(page));
  },
  fichaPage: async ({ page }, provide) => {
    await provide(new FichaPage(page));
  },
});

export { expect } from "@playwright/test";
