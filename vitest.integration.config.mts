import { defineConfig } from "vitest/config";

// Adaptadores (infrastructure/) y políticas RLS contra Supabase LOCAL. Se lanza con npm run test:integration.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["test/integration/**/*.test.ts"],
    fileParallelism: false, // comparten la misma base de datos
  },
});
