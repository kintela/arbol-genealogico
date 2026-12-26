import type { Phase } from "./sampling";

// Release Health (skill observability): objetivo de sesiones sin crash por fase, en %.
// Error budget = 100 - objetivo: en escala, 0,1 %. Lo usan scripts/salud-release.ts y la alerta de Sentry.
export const CRASH_FREE_TARGET: Record<Phase, number> = { mvp: 99, crecimiento: 99.5, escala: 99.9 };

const MIN_SESSIONS = 20;
const REGRESSION_FACTOR = 2;
const PERCENT = 100;

type ReleaseStats = { version: string; crashFreeSessions: number | null; sessions: number; newIssues: number };
type Status = "sano" | "vigilar" | "degradado" | "sin-datos";
type Verdict = { status: Status; reasons: string[]; budgetUsed: number | null };
type RawRelease = {
  version?: string;
  newGroups?: number;
  projects?: { healthData?: { crashFreeSessions?: number | null; totalSessions?: number; totalSessions24h?: number } }[];
};

const crashRate = (crashFree: number) => PERCENT - crashFree;
const round = (value: number) => Math.round(value * PERCENT) / PERCENT;

/** Versiones (la más reciente primero) a partir de `sentry release list --json`. */
export function parseReleases(json: unknown): ReleaseStats[] {
  const list = Array.isArray(json) ? json : ((json as { data?: unknown[] } | null)?.data ?? []);
  return (list as RawRelease[]).map((release) => {
    const health = release.projects?.[0]?.healthData ?? {};
    return {
      version: release.version ?? "?",
      crashFreeSessions: health.crashFreeSessions ?? null,
      sessions: health.totalSessions ?? health.totalSessions24h ?? 0,
      newIssues: release.newGroups ?? 0,
    };
  });
}

function regression(current: number, previous?: ReleaseStats): string | null {
  if (previous?.crashFreeSessions == null || crashRate(current) === 0) return null;
  const before = crashRate(previous.crashFreeSessions);
  if (crashRate(current) < before * REGRESSION_FACTOR) return null;
  return `Regresión: tasa de crash ${round(crashRate(current))} % frente a ${round(before)} % en ${previous.version}`;
}

export function evaluateRelease(phase: Phase, current: ReleaseStats, previous?: ReleaseStats): Verdict {
  const crashFree = current.crashFreeSessions;
  if (crashFree === null || current.sessions < MIN_SESSIONS) {
    return { status: "sin-datos", reasons: [`${current.sessions} sesiones: hacen falta ${MIN_SESSIONS} para juzgar la versión`], budgetUsed: null };
  }
  const target = CRASH_FREE_TARGET[phase];
  const budgetUsed = Math.round((crashRate(crashFree) / crashRate(target)) * PERCENT);
  const reasons = [
    crashFree < target ? `Sesiones sin crash ${round(crashFree)} % < objetivo ${target} % (error budget consumido: ${budgetUsed} %)` : null,
    regression(crashFree, previous),
    current.newIssues > 0 ? `${current.newIssues} issue(s) nuevo(s) en esta versión` : null,
  ].filter((reason): reason is string => reason !== null);
  if (crashFree < target) return { status: "degradado", reasons, budgetUsed };
  return { status: reasons.length > 0 ? "vigilar" : "sano", reasons, budgetUsed };
}
