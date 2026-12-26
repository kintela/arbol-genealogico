import appPhase from "../../../app-phase.json";

export const PHASES = ["mvp", "crecimiento", "escala"] as const;
export type Phase = (typeof PHASES)[number];

type Sampling = { traces: number; replaysSession: number; replaysOnError: number };

// Cuanto menos se sabe del producto, más se observa (MVP). En escala manda el volumen (y la cuota de Sentry).
const SAMPLING: Record<Phase, Sampling> = {
  mvp: { traces: 1, replaysSession: 0.1, replaysOnError: 1 },
  crecimiento: { traces: 0.3, replaysSession: 0.05, replaysOnError: 1 },
  escala: { traces: 0.1, replaysSession: 0.01, replaysOnError: 1 },
};

export function parsePhase(value: string): Phase {
  const phase = PHASES.find((candidate) => candidate === value);
  if (!phase) throw new Error(`Fase desconocida en app-phase.json: "${value}" (mvp | crecimiento | escala)`);
  return phase;
}

export const samplingFor = (phase: Phase): Sampling => SAMPLING[phase];

export const currentPhase = (): Phase => parsePhase(appPhase.phase);
