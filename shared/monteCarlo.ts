/** Monte Carlo throughput forecast from historical sprint velocities (AGILE-P3-004). */

export type MonteCarloInput = {
  /** Completed points per past sprint (oldest → newest or any order). */
  historicalCompletedPoints: number[];
  /** Remaining committed / backlog points to forecast. */
  remainingPoints: number;
  /** Assumed sprint length in calendar days for converting sprints → days. */
  sprintLengthDays?: number;
  trials?: number;
  seed?: number;
};

export type MonteCarloResult = {
  sampleSize: number;
  trials: number;
  sprintLengthDays: number;
  /** Forecasted number of sprints at percentiles. */
  p50Sprints: number | null;
  p85Sprints: number | null;
  p95Sprints: number | null;
  p50Days: number | null;
  p85Days: number | null;
  p95Days: number | null;
  meanVelocity: number | null;
  histogram: { bucket: number; count: number }[];
};

/** Mulberry32 — deterministic PRNG for reproducible forecasts in tests. */
function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function percentile(sorted: number[], p: number): number | null {
  if (sorted.length === 0) return null;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

/**
 * Simulate remaining work by repeatedly sampling historical sprint throughput
 * until cumulative points cover `remainingPoints`.
 */
export function simulateThroughputForecast(input: MonteCarloInput): MonteCarloResult {
  const samples = (input.historicalCompletedPoints || [])
    .map((n) => Number(n))
    .filter((n) => Number.isFinite(n) && n >= 0);
  const remaining = Math.max(0, Number(input.remainingPoints) || 0);
  const sprintLengthDays = Math.max(1, Number(input.sprintLengthDays) || 14);
  const trials = Math.min(Math.max(Number(input.trials) || 5000, 100), 20000);
  const rand = mulberry32(input.seed ?? 42);

  if (samples.length === 0 || remaining <= 0) {
    return {
      sampleSize: samples.length,
      trials: 0,
      sprintLengthDays,
      p50Sprints: remaining <= 0 ? 0 : null,
      p85Sprints: remaining <= 0 ? 0 : null,
      p95Sprints: remaining <= 0 ? 0 : null,
      p50Days: remaining <= 0 ? 0 : null,
      p85Days: remaining <= 0 ? 0 : null,
      p95Days: remaining <= 0 ? 0 : null,
      meanVelocity:
        samples.length > 0
          ? samples.reduce((a, b) => a + b, 0) / samples.length
          : null,
      histogram: [],
    };
  }

  // Avoid infinite loops if all historical velocities are 0
  const positive = samples.filter((s) => s > 0);
  const pool = positive.length > 0 ? positive : [0.01];

  const sprintCounts: number[] = [];
  for (let t = 0; t < trials; t++) {
    let done = 0;
    let sprints = 0;
    const maxSprints = 500;
    while (done < remaining && sprints < maxSprints) {
      const pick = pool[Math.floor(rand() * pool.length)]!;
      done += pick;
      sprints += 1;
    }
    sprintCounts.push(sprints);
  }

  sprintCounts.sort((a, b) => a - b);
  const p50 = percentile(sprintCounts, 50);
  const p85 = percentile(sprintCounts, 85);
  const p95 = percentile(sprintCounts, 95);

  const histMap = new Map<number, number>();
  for (const n of sprintCounts) {
    histMap.set(n, (histMap.get(n) || 0) + 1);
  }
  const histogram = [...histMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([bucket, count]) => ({ bucket, count }));

  const meanVelocity = samples.reduce((a, b) => a + b, 0) / samples.length;

  return {
    sampleSize: samples.length,
    trials,
    sprintLengthDays,
    p50Sprints: p50,
    p85Sprints: p85,
    p95Sprints: p95,
    p50Days: p50 == null ? null : p50 * sprintLengthDays,
    p85Days: p85 == null ? null : p85 * sprintLengthDays,
    p95Days: p95 == null ? null : p95 * sprintLengthDays,
    meanVelocity,
    histogram,
  };
}
