import { readFileSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// Navegadores según la fase del producto (app-phase.json): MVP solo Chromium; escala, todos.
const { phase } = JSON.parse(readFileSync("app-phase.json", "utf8")) as { phase: "mvp" | "crecimiento" | "escala" };
const BROWSERS = {
  mvp: ["chromium"],
  crecimiento: ["chromium", "mobile-chrome"],
  escala: ["chromium", "firefox", "webkit", "mobile-chrome"],
}[phase];
const functional = [
  { name: "chromium", use: { ...devices["Desktop Chrome"] }, testIgnore: /visual\// },
  { name: "firefox", use: { ...devices["Desktop Firefox"] }, testIgnore: /visual\// },
  { name: "webkit", use: { ...devices["Desktop Safari"] }, testIgnore: /visual\// },
  { name: "mobile-chrome", use: { ...devices["Pixel 7"] }, testIgnore: /visual\// },
].filter((project) => BROWSERS.includes(project.name));

// Puerto propio para E2E: no reutiliza un `npm run dev` normal (que apunta al Supabase remoto)
const PORT = Number(process.env.E2E_PORT ?? 3100);

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // Informes: consola + HTML navegable (npm run test:e2e:report) + JSON para agentes y métricas
  reporter: [["list"], ["html", { open: "never" }], ["json", { outputFile: "test-results/results.json" }]],
  // Depuración rica solo cuando algo falla: trace (timeline, red, consola, DOM), vídeo y captura
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    video: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  // Baselines visuales por sistema operativo (las fuentes de Mac, Windows y Linux renderizan distinto)
  snapshotPathTemplate: "{testDir}/__screenshots__/{testFilePath}/{arg}-{projectName}-{platform}{ext}",
  expect: { toHaveScreenshot: { maxDiffPixels: 100, animations: "disabled" } },
  projects: [
    // Funcionales cross-browser según la fase (acotar con --project=chromium)
    ...functional,
    // Regresión visual: solo Chromium, para tener una única baseline por sistema
    { name: "visual", use: { ...devices["Desktop Chrome"] }, testMatch: /visual\/.*\.spec\.ts/ },
  ],
  // Lanzar siempre con npm run test:e2e (scripts/e2e.sh), que pasa las claves del Supabase local
  webServer: { command: `npm run dev -- --port ${PORT}`, url: `http://localhost:${PORT}`, reuseExistingServer: !process.env.CI },
});
