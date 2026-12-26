import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Fase del producto (app-phase.json, skill observability): los umbrales crecen con ella.
// Las features en "observar" no tienen umbral (solo happy path) hasta que se consolidan.
type Phase = "mvp" | "crecimiento" | "escala";
const { phase, observar = [] } = JSON.parse(readFileSync("app-phase.json", "utf8")) as { phase: Phase; observar?: string[] };
const all = (n: number) => ({ functions: n, lines: n, branches: n, statements: n });
const area = (n: number) => ({ functions: 100, lines: n, branches: n, statements: n });
// Core: dinero, seguridad y reglas de negocio (las 4 preguntas dicen TESTEAR): 100 % en cualquier fase
const CORE = {
  "src/shared/utils/**": all(100),
  "src/features/*/domain/**": all(100),
  "src/features/*/application/**": all(100),
};
const THRESHOLDS = {
  // MVP: aprender rápido. Solo el Core; el resto, happy path y observabilidad.
  mvp: { ...CORE },
  // Crecimiento: 50/50. Lo consolidado se blinda; lo nuevo sigue en "observar".
  crecimiento: {
    ...all(70), functions: 80, ...CORE,
    "src/shared/providers/**": all(85), "src/features/*/presentation/**": all(70),
    "src/**/components/**": all(70), "src/features/*/{actions,queries}.ts": all(70), "src/features/*/services/**": all(70),
  },
  // Escala: regresión. La estabilidad de lo que ya funciona manda.
  escala: {
    ...area(80), ...CORE,
    "src/shared/providers/**": area(95), "src/features/*/presentation/state/**": area(95), "src/features/*/presentation/**": area(85),
    "src/**/components/**": area(85), "src/features/*/{actions,queries}.ts": area(80), "src/features/*/services/**": area(80),
  },
}[phase];

// Dos proyectos: "ui" (componentes, jsdom + React Testing Library + MSW) y "node" (lógica de servidor).
export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true }, // alias "@/..." de tsconfig
  test: {
    // Entorno limpio en cada test: resetea mocks (también los *Once sin consumir) y vi.stubGlobal
    mockReset: true,
    unstubGlobals: true,
    projects: [
      {
        extends: true,
        test: { name: "ui", environment: "jsdom", include: ["test/unit/**/*.test.tsx"], setupFiles: ["test/setup.ui.ts"] },
      },
      {
        extends: true,
        test: { name: "node", environment: "node", include: ["test/unit/**/*.node.test.ts"], setupFiles: ["test/setup.node.ts"] },
      },
    ],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      // Infraestructura (0 %): tipos, constantes, interfaces/puertos y clientes; TypeScript ya los valida
      exclude: [
        "src/**/*.d.ts", "src/app/layout.tsx", "src/lib/supabase/**",
        "src/**/types.ts", "src/shared/types/**", "src/**/constants.ts", "src/shared/constants/**", "src/features/*/application/ports/**",
        // Adaptadores: se prueban contra Supabase local (test/integration), no aquí. composition.ts solo conecta piezas.
        "src/features/*/infrastructure/**", "src/features/*/composition.ts",
        // Sentry: configuración del SDK (la lógica está en src/shared/observability, con tests)
        "src/instrumentation*.ts", "src/lib/sentry/**", "src/app/global-error.tsx",
        ...observar.map((feature) => `src/features/${feature}/**`),
      ],
      // Cobertura por riesgo (skill testing) y por fase (skill observability): Core 100 % siempre,
      // el resto según la fase. Se suben con /subir-fase, no se bajan sin aprobación.
      thresholds: THRESHOLDS,
    },
  },
});
