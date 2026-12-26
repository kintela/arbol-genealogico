import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import sonarjs from "eslint-plugin-sonarjs";
import { capas } from "./scripts/eslint-capas.mjs";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Calidad: code smells (skill code-quality). Errores, no avisos: el lint en rojo bloquea.
  sonarjs.configs.recommended,
  // Arquitectura: las dependencias van hacia el dominio (ver «Estructura» en AGENTS.md)
  // Entre corchetes, los paquetes de npm que pueden usar domain/ y application/ (cada uno, con su ADR)
  capas([]),
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "sonarjs/cognitive-complexity": ["error", 15],
      "sonarjs/no-identical-functions": "error",
      "sonarjs/no-duplicate-string": ["error", { threshold: 3 }],
      "max-params": ["error", 3],
      "max-lines": ["error", { max: 300, skipBlankLines: true, skipComments: true }],
      "max-lines-per-function": ["error", { max: 80, skipBlankLines: true, skipComments: true }],
      "max-depth": ["error", 3],
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "no-unreachable": "error",
      "no-console": ["error", { allow: ["warn", "error"] }],
    },
  },
  {
    // Números mágicos solo en la lógica (.ts); en JSX los tamaños y props numéricos son legibles
    files: ["src/**/*.ts"],
    rules: {
      "@typescript-eslint/no-magic-numbers": ["error", {
        ignore: [-1, 0, 1, 2, 100], ignoreEnums: true, ignoreNumericLiteralTypes: true,
        ignoreReadonlyClassProperties: true, ignoreTypeIndexes: true,
      }],
    },
  },
  {
    // En tests se permite lo que en código sería un smell (datos repetidos, funciones largas)
    files: ["test/**", "e2e/**"],
    rules: {
      "sonarjs/no-duplicate-string": "off",
      "max-lines-per-function": "off",
      "sonarjs/no-hardcoded-ip": "off",
    },
  },
  {
    // Con Page Object Model los expect viven en los métodos should* del Page Object.
    // En test/ sigue activa: un test sin aserción es cobertura inflada.
    files: ["e2e/**"],
    rules: { "sonarjs/assertions-in-tests": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".claude/**",
    ".codex/**",
    ".agents/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    ".stryker-tmp/**",
    "reports/**",
    "src/lib/supabase/database.types.ts",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
