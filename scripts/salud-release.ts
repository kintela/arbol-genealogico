// Release Health de la última versión en producción frente al objetivo de la fase (app-phase.json).
// Uso: npm run release:health (lo lanza /salud-release). Necesita la CLI `sentry` con sesión y Node >= 22.18.
// Sale con código 1 si la versión está DEGRADADA (sirve de puerta en un CI).
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { delimiter } from "node:path";
import { CRASH_FREE_TARGET, evaluateRelease, parseReleases } from "../src/shared/observability/releaseHealth.ts";
import type { Phase } from "../src/shared/observability/sampling.ts";

const target = process.argv[2];
if (!target) {
  console.error("Uso: node scripts/salud-release.ts <org>/<proyecto>");
  process.exit(2);
}
const { phase } = JSON.parse(readFileSync("app-phase.json", "utf8")) as { phase: Phase };
// La CLI `sentry` global (brew o npm -g), no la que @sentry/nextjs trae en node_modules/.bin (más antigua)
const PATH = (process.env.PATH ?? "").split(delimiter).filter((dir) => !dir.includes("node_modules")).join(delimiter);
const raw = execFileSync(
  // eslint-disable-next-line sonarjs/no-os-command-from-path -- PATH del usuario, igual que gh o vercel
  "sentry",
  ["release", "list", target, "--environment", "production", "--period", "24h", "--limit", "2", "--json"],
  { encoding: "utf8", shell: process.platform === "win32", env: { ...process.env, PATH } },
);
const [current, previous] = parseReleases(JSON.parse(raw));
if (!current) {
  console.log("Sin versiones en producción todavía.");
  process.exit(0);
}
const verdict = evaluateRelease(phase, current, previous);
const icon = { sano: "✅", vigilar: "⚠️", degradado: "🚨", "sin-datos": "…" }[verdict.status];
console.log(`${icon} Versión ${current.version} (fase ${phase}, objetivo ${CRASH_FREE_TARGET[phase]} % de sesiones sin crash)`);
console.log(`   Sesiones: ${current.sessions} · sin crash: ${current.crashFreeSessions ?? "?"} % · issues nuevos: ${current.newIssues}`);
for (const reason of verdict.reasons) console.log(`   - ${reason}`);
if (verdict.status === "degradado") console.log("   Considera volver a la versión anterior: vercel rollback (con aprobación).");
process.exit(verdict.status === "degradado" ? 1 : 0);
