import { describe, expect, it } from "vitest";
import {
  buildSprintMetricsSnapshot,
  computeAverageVelocity,
  computeCapacityLoad,
  computeDeliveryPredictability,
  sprintCompletedPoints,
  sprintCommittedPoints,
} from "./sprintMetrics";

describe("sprintMetrics — velocity", () => {
  it("averages per-sprint completed points (20 + 10 → 15), not lifetime÷count", () => {
    const sprints = [
      { id: "a", status: "COMPLETED", endDate: "2026-07-01" },
      { id: "b", status: "COMPLETED", endDate: "2026-07-15" },
    ];
    const tasks = [
      { sprintId: "a", status: "done", storyPoints: 20 },
      { sprintId: "b", status: "done", storyPoints: 10 },
      // Org-wide done outside these sprints must NOT inflate velocity
      { sprintId: null, status: "done", storyPoints: 100 },
      { sprintId: "other", status: "done", storyPoints: 50 },
    ];

    const result = computeAverageVelocity(sprints, tasks);

    expect(result.sampleSize).toBe(2);
    expect(result.velocity).toBe(15);
    expect(result.sampleCompletedPoints).toBe(30);
    expect(result.source).toBe("live");
  });

  it("does not use lifetime done ÷ completed sprint count (regression)", () => {
    const sprints = [
      { id: "a", status: "COMPLETED", endDate: "2026-06-01" },
      { id: "b", status: "COMPLETED", endDate: "2026-07-01" },
    ];
    // Wrong formula would be (20+10+100)/2 = 65
    const tasks = [
      { sprintId: "a", status: "done", storyPoints: 20 },
      { sprintId: "b", status: "done", storyPoints: 10 },
      { sprintId: null, status: "done", storyPoints: 100 },
    ];

    const result = computeAverageVelocity(sprints, tasks);
    expect(result.velocity).toBe(15);
    expect(result.velocity).not.toBe(65);
  });

  it("ignores PLANNED/ACTIVE sprints in velocity sample", () => {
    const sprints = [
      { id: "done", status: "COMPLETED", endDate: "2026-07-01" },
      { id: "active", status: "ACTIVE", endDate: "2026-07-20" },
      { id: "planned", status: "PLANNED" },
    ];
    const tasks = [
      { sprintId: "done", status: "done", storyPoints: 8 },
      { sprintId: "active", status: "done", storyPoints: 99 },
    ];

    const result = computeAverageVelocity(sprints, tasks);
    expect(result.sampleSize).toBe(1);
    expect(result.velocity).toBe(8);
  });

  it("returns null velocity when no completed sprints", () => {
    const result = computeAverageVelocity(
      [{ id: "a", status: "ACTIVE" }],
      [{ sprintId: "a", status: "done", storyPoints: 5 }]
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
      { sprintId: "old", status: "done", storyPoints: 100 },
      { sprintId: "mid", status: "done", storyPoints: 10 },
      { sprintId: "new", status: "done", storyPoints: 20 },
    ];

    const result = computeAverageVelocity(sprints, tasks, { lastN: 2 });
    expect(result.sampleSize).toBe(2);
    expect(result.perSprint.map((p) => p.sprintId)).toEqual(["new", "mid"]);
    expect(result.velocity).toBe(15); // (20+10)/2
  });

  it("prefers metrics.completedPoints snapshot when present", () => {
    const sprints = [
      {
        id: "a",
        status: "COMPLETED",
        endDate: "2026-07-01",
        metrics: { completedPoints: 20, committedPoints: 30 },
      },
      {
        id: "b",
        status: "COMPLETED",
        endDate: "2026-07-15",
        metrics: { completedPoints: 10 },
      },
    ];
    // Live task attribution would be wrong / empty — snapshots win
    const tasks = [{ sprintId: "a", status: "done", storyPoints: 999 }];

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
        metrics: { completedPoints: 20 },
      },
      { id: "b", status: "COMPLETED", endDate: "2026-07-15" },
    ];
    const tasks = [{ sprintId: "b", status: "done", storyPoints: 10 }];

    const result = computeAverageVelocity(sprints, tasks);
    expect(result.source).toBe("mixed");
    expect(result.velocity).toBe(15);
  });
});

describe("sprintMetrics — point helpers", () => {
  it("sums done points on sprint for live completedPoints", () => {
    expect(
      sprintCompletedPoints({ id: "s1", status: "COMPLETED" }, [
        { sprintId: "s1", status: "done", storyPoints: 3 },
        { sprintId: "s1", status: "todo", storyPoints: 5 },
        { sprintId: "s2", status: "done", storyPoints: 8 },
      ])
    ).toBe(3);
  });

  it("sums all sprint tasks for live committedPoints", () => {
    expect(
      sprintCommittedPoints({ id: "s1", status: "ACTIVE" }, [
        { sprintId: "s1", status: "done", storyPoints: 3 },
        { sprintId: "s1", status: "todo", storyPoints: 5 },
      ])
    ).toBe(8);
  });
});

describe("buildSprintMetricsSnapshot", () => {
  it("stores committed, completed, and carry-over before incomplete tasks leave", () => {
    const snapshot = buildSprintMetricsSnapshot(
      [
        { status: "done", storyPoints: 8 },
        { status: "done", storyPoints: 5 },
        { status: "todo", storyPoints: 3 },
        { status: "in-progress", storyPoints: 2 },
      ],
      { completedAt: "2026-07-28T12:00:00.000Z" }
    );

    expect(snapshot).toEqual({
      committedPoints: 18,
      completedPoints: 13,
      carryOverCount: 2,
      carryOverPoints: 5,
      completedAt: "2026-07-28T12:00:00.000Z",
    });
  });

  it("handles empty sprint", () => {
    const snapshot = buildSprintMetricsSnapshot([]);
    expect(snapshot.committedPoints).toBe(0);
    expect(snapshot.completedPoints).toBe(0);
    expect(snapshot.carryOverCount).toBe(0);
    expect(snapshot.carryOverPoints).toBe(0);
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
          metrics: { committedPoints: 10, completedPoints: 8, carryOverPoints: 2 },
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
          metrics: { committedPoints: 10, completedPoints: 8, carryOverPoints: 2 },
        },
        {
          id: "b",
          status: "COMPLETED",
          endDate: "2026-07-15",
          metrics: { committedPoints: 20, completedPoints: 10, carryOverPoints: 10 },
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
      plannedPoints: 20,
      capacityPoints: null,
      overCapacity: false,
      loadPercent: null,
    });
  });

  it("warns when planned exceeds capacity", () => {
    expect(computeCapacityLoad(25, 20)).toEqual({
      plannedPoints: 25,
      capacityPoints: 20,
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
