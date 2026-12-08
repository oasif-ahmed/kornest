import { describe, expect, it } from "vitest";
import {
  buildSprintMetricsSnapshot,
  computeAverageVelocity,
  computeCapacityLoad,
  computeDeliveryPredictability,
  sprintCompletedTasks,
  sprintCommittedTasks,
} from "./sprintMetrics";

describe("sprintMetrics — velocity", () => {
  it("averages per-sprint completed tasks, not lifetime÷count", () => {
    const sprints = [
      { id: "a", status: "COMPLETED", endDate: "2026-07-01" },
      { id: "b", status: "COMPLETED", endDate: "2026-07-15" },
    ];
    const tasks = [
      { sprintId: "a", status: "done" },
      { sprintId: "b", status: "done" },
      // Org-wide done outside these sprints must NOT inflate velocity
      { sprintId: null, status: "done" },
      { sprintId: "other", status: "done" },
    ];

    const result = computeAverageVelocity(sprints, tasks);

    expect(result.sampleSize).toBe(2);
    expect(result.velocity).toBe(1);
    expect(result.sampleCompletedTasks).toBe(2);
    expect(result.source).toBe("live");
  });

  it("does not use lifetime done ÷ completed sprint count (regression)", () => {
    const sprints = [
      { id: "a", status: "COMPLETED", endDate: "2026-06-01" },
      { id: "b", status: "COMPLETED", endDate: "2026-07-01" },
    ];
    // Wrong formula would be (2+1+100)/2 = 51.5
    const tasks = [
      { sprintId: "a", status: "done" },
      { sprintId: "b", status: "done" },
      ...Array.from({ length: 100 }, () => ({ sprintId: null, status: "done" })),
    ];

    const result = computeAverageVelocity(sprints, tasks);
    expect(result.velocity).toBe(1);
    expect(result.velocity).not.toBe(52);
  });

  it("ignores PLANNED/ACTIVE sprints in velocity sample", () => {
    const sprints = [
      { id: "done", status: "COMPLETED", endDate: "2026-07-01" },
      { id: "active", status: "ACTIVE", endDate: "2026-07-20" },
      { id: "planned", status: "PLANNED" },
    ];
    const tasks = [
      { sprintId: "done", status: "done" },
      { sprintId: "active", status: "done" },
    ];

    const result = computeAverageVelocity(sprints, tasks);
    expect(result.sampleSize).toBe(1);
    expect(result.velocity).toBe(1);
  });

  it("returns null velocity when no completed sprints", () => {
    const result = computeAverageVelocity(
      [{ id: "a", status: "ACTIVE" }],
      [{ sprintId: "a", status: "done" }]
    );
    expect(result.velocity).toBeNull();
    expect(result.sampleSize).toBe(0);
  });

  it("uses last N completed sprints by endDate (newest first)", () => {
    const sprints = [
      { id: "old", status: "COMPLETED", endDate: "2026-01-01" },
      { id: "mid", status: "COMPLETED", endDate: "2026-03-01" },
      { id: "new", status: "COMPLETED", endDate: "2026-05-01" },
    ];
    const tasks = [
      { sprintId: "old", status: "done" },
      { sprintId: "mid", status: "done" },
      { sprintId: "mid", status: "done" },
      { sprintId: "new", status: "done" },
    ];

    const result = computeAverageVelocity(sprints, tasks, { lastN: 2 });
    expect(result.sampleSize).toBe(2);
    expect(result.perSprint.map((p) => p.sprintId)).toEqual(["new", "mid"]);
    expect(result.velocity).toBe(2); // (1 + 2) / 2 = 1.5 → 2
  });

  it("prefers metrics.completedTasks snapshot when present", () => {
    const sprints = [
      {
        id: "a",
        status: "COMPLETED",
        endDate: "2026-07-01",
        metrics: { completedTasks: 20, committedTasks: 30 },
      },
      {
        id: "b",
        status: "COMPLETED",
        endDate: "2026-07-15",
        metrics: { completedTasks: 10 },
      },
    ];
    // Live task attribution would be wrong / empty — snapshots win
    const tasks = [{ sprintId: "a", status: "done" }];

    const result = computeAverageVelocity(sprints, tasks);
    expect(result.velocity).toBe(15);
    expect(result.source).toBe("snapshot");
    expect(result.perSprint.every((p) => p.usedSnapshot)).toBe(true);
  });

  it("marks source mixed when some sprints have snapshots", () => {
    const sprints = [
      {
        id: "a",
        status: "COMPLETED",
        endDate: "2026-07-01",
        metrics: { completedTasks: 20 },
      },
      { id: "b", status: "COMPLETED", endDate: "2026-07-15" },
    ];
    const tasks = Array.from({ length: 10 }, () => ({ sprintId: "b", status: "done" }));

    const result = computeAverageVelocity(sprints, tasks);
    expect(result.source).toBe("mixed");
    expect(result.velocity).toBe(15);
  });
});

describe("sprintMetrics — task helpers", () => {
  it("counts done tasks on sprint for live completedTasks", () => {
    expect(
      sprintCompletedTasks({ id: "s1", status: "COMPLETED" }, [
        { sprintId: "s1", status: "done" },
        { sprintId: "s1", status: "todo" },
        { sprintId: "s2", status: "done" },
      ])
    ).toBe(1);
  });

  it("counts all sprint tasks for live committedTasks", () => {
    expect(
      sprintCommittedTasks({ id: "s1", status: "ACTIVE" }, [
        { sprintId: "s1", status: "done" },
        { sprintId: "s1", status: "todo" },
      ])
    ).toBe(2);
  });
});

describe("buildSprintMetricsSnapshot", () => {
  it("stores committed, completed, and carry-over before incomplete tasks leave", () => {
    const snapshot = buildSprintMetricsSnapshot(
      [
        { status: "done" },
        { status: "done" },
        { status: "todo" },
        { status: "in-progress" },
      ],
      { completedAt: "2026-07-28T12:00:00.000Z" }
    );

    expect(snapshot).toEqual({
      committedTasks: 4,
      completedTasks: 2,
      carryOverCount: 2,
      carryOverTasks: 2,
      completedAt: "2026-07-28T12:00:00.000Z",
    });
  });

  it("handles empty sprint", () => {
    const snapshot = buildSprintMetricsSnapshot([]);
    expect(snapshot.committedTasks).toBe(0);
    expect(snapshot.completedTasks).toBe(0);
    expect(snapshot.carryOverCount).toBe(0);
    expect(snapshot.carryOverTasks).toBe(0);
    expect(snapshot.completedAt).toBeTruthy();
  });
});

describe("computeDeliveryPredictability", () => {
  it("returns empty until 2 completed sprints with commitment", () => {
    const result = computeDeliveryPredictability(
      [
        {
          id: "a",
          status: "COMPLETED",
          endDate: "2026-07-01",
          metrics: { committedTasks: 10, completedTasks: 8, carryOverTasks: 2 },
        },
      ],
      []
    );
    expect(result.empty).toBe(true);
  });

  it("averages predictability and carry-over rate", () => {
    const result = computeDeliveryPredictability(
      [
        {
          id: "a",
          status: "COMPLETED",
          endDate: "2026-07-01",
          metrics: { committedTasks: 10, completedTasks: 8, carryOverTasks: 2 },
        },
        {
          id: "b",
          status: "COMPLETED",
          endDate: "2026-07-15",
          metrics: { committedTasks: 20, completedTasks: 10, carryOverTasks: 10 },
        },
      ],
      []
    );
    expect(result.empty).toBe(false);
    expect(result.avgPredictabilityPercent).toBe(65);
    expect(result.avgCarryOverRatePercent).toBe(35);
  });
});

describe("computeCapacityLoad", () => {
  it("reports no capacity when unset", () => {
    expect(computeCapacityLoad(20, null)).toEqual({
      plannedTasks: 20,
      capacityTasks: null,
      overCapacity: false,
      loadPercent: null,
    });
  });

  it("warns when planned exceeds capacity", () => {
    expect(computeCapacityLoad(25, 20)).toEqual({
      plannedTasks: 25,
      capacityTasks: 20,
      overCapacity: true,
      loadPercent: 125,
    });
  });

  it("is ok when planned is within capacity", () => {
    expect(computeCapacityLoad(15, 20)).toMatchObject({
      overCapacity: false,
      loadPercent: 75,
    });
  });
});
