import { describe, expect, it } from "vitest";
import {
  computeProjectHealth,
  countOverdueOpenTasks,
  formatProjectHealthFields,
  getEffectiveHealth,
} from "./projectHealth";

const NOW = new Date("2026-07-28T12:00:00.000Z");

describe("projectHealth", () => {
  it("returns On Track with zero tasks and no due date", () => {
    expect(
      computeProjectHealth({
        progress: 0,
        overdueOpenTaskCount: 0,
        now: NOW,
      })
    ).toBe("On Track");
  });

  it("returns Off Track with 3+ overdue open tasks", () => {
    expect(
      computeProjectHealth({
        progress: 40,
        overdueOpenTaskCount: 3,
        now: NOW,
      })
    ).toBe("Off Track");
  });

  it("returns At Risk with high progress and one overdue task", () => {
    expect(
      computeProjectHealth({
        progress: 90,
        overdueOpenTaskCount: 1,
        now: NOW,
      })
    ).toBe("At Risk");
  });

  it("returns At Risk when project due date passed with moderate progress", () => {
    expect(
      computeProjectHealth({
        progress: 60,
        dueDate: "2026-07-01",
        overdueOpenTaskCount: 0,
        now: NOW,
      })
    ).toBe("At Risk");
  });

  it("returns Off Track when project due date passed with low progress", () => {
    expect(
      computeProjectHealth({
        progress: 30,
        dueDate: "2026-07-01",
        overdueOpenTaskCount: 0,
        now: NOW,
      })
    ).toBe("Off Track");
  });

  it("counts overdue open tasks only", () => {
    expect(
      countOverdueOpenTasks(
        [
          { status: "todo", dueDate: "2026-07-01" },
          { status: "done", dueDate: "2026-07-01" },
          { status: "in-progress", dueDate: "2026-08-01" },
        ],
        NOW
      )
    ).toBe(1);
  });

  it("uses health override when set", () => {
    expect(getEffectiveHealth("On Track", "Off Track")).toBe("Off Track");
  });

  it("derives API health fields without stored statusColor", () => {
    const fields = formatProjectHealthFields({
      computedHealth: "At Risk",
      lifecycleStatus: "Active",
    });
    expect(fields.health).toBe("At Risk");
    expect(fields.statusColor).toBe("bg-amber-500");
    expect(fields.lifecycleStatus).toBe("Active");
  });
});
