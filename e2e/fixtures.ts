import { test as base } from "@playwright/test";
import { HomePage } from "./pages/HomePage";

// Los tests reciben los Page Objects ya creados: test("...", async ({ homePage }) => ...)
type Pages = { homePage: HomePage };

export const test = base.extend<Pages>({
  homePage: async ({ page }, provide) => {
    await provide(new HomePage(page)); // "provide" y no "use": ESLint lo confundiría con un hook de React
  },
});

export { expect } from "@playwright/test";
