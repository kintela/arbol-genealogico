// Mutation testing del núcleo crítico (Core): detecta tests que cubren pero no comprueban nada.
import { readFileSync } from "node:fs";

// Por fase (app-phase.json): en MVP informa sin bloquear; crecimiento 70 %; escala 80 %.
const { phase, observar = [] } = JSON.parse(readFileSync("app-phase.json", "utf8"));
const BREAK = { mvp: null, crecimiento: 70, escala: 80 }[phase];

const config = {
  testRunner: "vitest",
  vitest: { configFile: "vitest.config.mts" },
  mutate: [
    "src/shared/utils/**/*.ts",
    "src/features/*/domain/**/*.ts",
    "src/features/*/application/**/*.ts",
    "!src/features/*/application/ports/**",
    "!src/**/*.d.ts",
    ...observar.map((feature) => `!src/features/${feature}/**`),
  ],
  // Stryker copia el proyecto y falla con los symlinks de .claude/skills
  ignorePatterns: [".claude", ".codex", ".agents"],
  reporters: ["clear-text", "progress", "html"],
  htmlReporter: { fileName: "reports/mutation/index.html" },
  thresholds: { high: 90, low: 80, break: BREAK },
  incremental: true,
  incrementalFile: "reports/stryker-incremental.json",
};

export default config;
