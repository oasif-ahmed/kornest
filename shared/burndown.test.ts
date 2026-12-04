import { describe, expect, it } from "vitest";
import { computeBurndownSeries } from "./burndown";

describe("computeBurndownSeries", () => {
  const sprintId = "sprint1";
  const start = "2026-07-01T00:00:00.000Z";
  const end = "2026-07-04T00:00:00.000Z"; // 4 days → indices 0..3

  it("builds ideal line from committed baseline to zero", () => {
    const result = computeBurndownSeries({
      sprintId,
      startDate: start,
      endDate: end,
      now: "2026-07-01T12:00:00.000Z",
      committedBaseline: 30,
      tasks: [{ id: "t1", storyPoints: 30, status: "todo", sprintId }],
      history: [],
    });

    expect(result.initialPoints).toBe(30);
    expect(result.days[0].idealPoints).toBe(30);
    expect(result.days[result.days.length - 1].idealPoints).toBe(0);
  });

  it("reduces remaining when work is marked done", () => {
    const result = computeBurndownSeries({
      sprintId,
      startDate: start,
      endDate: end,
      now: "2026-07-03T12:00:00.000Z",
      tasks: [{ id: "t1", storyPoints: 10, status: "done", sprintId }],
      history: [
        {
          taskId: "t1",
          action: "STATUS_CHANGE",
          fromValue: "todo",
          toValue: "done",
          timestamp: "2026-07-02T10:00:00.000Z",
        },
      ],
    });

    // Day 0 (Jul 1): still open
    expect(result.days[0].remainingPoints).toBe(10);
    // Day 1 (Jul 2): done
    expect(result.days[1].remainingPoints).toBe(0);
  });

  it("adds points back when work is reopened", () => {
    const result = computeBurndownSeries({
      sprintId,
      startDate: start,
      endDate: end,
      now: "2026-07-04T12:00:00.000Z",
      tasks: [{ id: "t1", storyPoints: 8, status: "todo", sprintId }],
      history: [
        {
          taskId: "t1",
          action: "STATUS_CHANGE",
          fromValue: "todo",
          toValue: "done",
          timestamp: "2026-07-02T10:00:00.000Z",
        },
        {
          taskId: "t1",
          action: "STATUS_CHANGE",
          fromValue: "done",
          toValue: "todo",
          timestamp: "2026-07-03T10:00:00.000Z",
        },
      ],
    });

    expect(result.days[0].remainingPoints).toBe(8);
    expect(result.days[1].remainingPoints).toBe(0);
    expect(result.days[2].remainingPoints).toBe(8);
  });

  it("applies point edits to remaining when not done", () => {
    const result = computeBurndownSeries({
      sprintId,
      startDate: start,
      endDate: end,
      now: "2026-07-03T12:00:00.000Z",
      tasks: [{ id: "t1", storyPoints: 13, status: "todo", sprintId }],
      history: [
        {
          taskId: "t1",
          action: "POINTS_CHANGE",
          fromValue: 5,
          toValue: 13,
          timestamp: "2026-07-02T09:00:00.000Z",
        },
      ],
    });

    expect(result.days[0].remainingPoints).toBe(5);
    expect(result.days[1].remainingPoints).toBe(13);
  });

  it("freezes actual remaining after completedAt (carry-over must not rewrite history)", () => {
    const result = computeBurndownSeries({
      sprintId,
      startDate: start,
      endDate: end,
      now: "2026-07-10T12:00:00.000Z",
      freezeAt: "2026-07-02T18:00:00.000Z",
      committedBaseline: 10,
      tasks: [{ id: "t1", storyPoints: 10, status: "todo", sprintId: null }],
      history: [
        {
          taskId: "t1",
          action: "STATUS_CHANGE",
          fromValue: "todo",
          toValue: "done",
          timestamp: "2026-07-02T10:00:00.000Z",
        },
        // Post-complete noise should not appear on chart days after freeze
        {
          taskId: "t1",
          action: "SPRINT_CHANGE",
          fromValue: sprintId,
          toValue: null,
          timestamp: "2026-07-02T19:00:00.000Z",
        },
      ],
    });

    expect(result.initialPoints).toBe(10);
    expect(result.days[0].remainingPoints).toBe(10);
    expect(result.days[1].remainingPoints).toBe(0);
    // Jul 3 and Jul 4 are after freeze → null
    expect(result.days[2].remainingPoints).toBeNull();
    expect(result.days[3].remainingPoints).toBeNull();
  });
});
