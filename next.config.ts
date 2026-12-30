import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // En desarrollo, Next escribe en la terminal los argumentos de cada Server Action, contraseñas incluidas.
  logging: { serverFunctions: false },
  // La página principal es «Mis árboles»; sin sesión, el proxy manda de ahí a entrar (RF-37).
  redirects: async () => [{ source: "/", destination: "/arboles", permanent: false }],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  sourcemaps: { deleteSourcemapsAfterUpload: true },
  reactComponentAnnotation: { enabled: true },
});
