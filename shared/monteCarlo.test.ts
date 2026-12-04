import { describe, expect, it } from "vitest";
import { simulateThroughputForecast } from "./monteCarlo";

describe("simulateThroughputForecast", () => {
  it("returns zeros when remaining is 0", () => {
    const r = simulateThroughputForecast({
      historicalCompletedPoints: [10, 12, 8],
      remainingPoints: 0,
      seed: 1,
    });
    expect(r.p50Sprints).toBe(0);
    expect(r.p50Days).toBe(0);
  });

  it("forecasts from historical velocity", () => {
    const r = simulateThroughputForecast({
      historicalCompletedPoints: [10, 10, 10],
      remainingPoints: 30,
      sprintLengthDays: 14,
      trials: 1000,
      seed: 7,
    });
    expect(r.sampleSize).toBe(3);
    expect(r.p50Sprints).toBe(3);
    expect(r.p50Days).toBe(42);
    expect(r.meanVelocity).toBe(10);
  });

  it("returns null percentiles without samples", () => {
    const r = simulateThroughputForecast({
      historicalCompletedPoints: [],
      remainingPoints: 20,
    });
    expect(r.p50Sprints).toBeNull();
    expect(r.sampleSize).toBe(0);
  });
});
