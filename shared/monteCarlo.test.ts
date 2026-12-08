import { describe, expect, it } from "vitest";
import { simulateThroughputForecast } from "./monteCarlo";

describe("simulateThroughputForecast", () => {
  it("returns zeros when remaining is 0", () => {
    const r = simulateThroughputForecast({
      historicalCompletedTasks: [10, 12, 8],
      remainingTasks: 0,
      seed: 1,
    });
    expect(r.p50Sprints).toBe(0);
    expect(r.p50Days).toBe(0);
  });

  it("forecasts from historical throughput", () => {
    const r = simulateThroughputForecast({
      historicalCompletedTasks: [10, 10, 10],
      remainingTasks: 30,
      sprintLengthDays: 14,
      trials: 1000,
      seed: 7,
    });
    expect(r.sampleSize).toBe(3);
    expect(r.p50Sprints).toBe(3);
    expect(r.p50Days).toBe(42);
    expect(r.meanThroughput).toBe(10);
  });

  it("returns null percentiles without samples", () => {
    const r = simulateThroughputForecast({
      historicalCompletedTasks: [],
      remainingTasks: 20,
    });
    expect(r.p50Sprints).toBeNull();
    expect(r.sampleSize).toBe(0);
  });
});
