import { describe, expect, it } from "vitest";
import { Task } from "../models/Task";

describe("Task indexes (AGILE-P1-007)", () => {
  it("defines compound indexes for board/backlog queries", () => {
    const indexes = (Task as any).schema.indexes() as Array<
      [Record<string, number>, Record<string, unknown>?]
    >;
    const keys = indexes.map(([key]) => key);

    const has = (want: Record<string, number>) =>
      keys.some((k) => {
        const wk = Object.keys(want);
        const kk = Object.keys(k);
        return wk.length === kk.length && wk.every((field) => k[field] === want[field]);
      });

    expect(has({ organizationId: 1, sprintId: 1 })).toBe(true);
    expect(has({ organizationId: 1, backlogRank: 1 })).toBe(true);
    expect(has({ organizationId: 1, sprintId: 1, status: 1 })).toBe(true);
  });
});
