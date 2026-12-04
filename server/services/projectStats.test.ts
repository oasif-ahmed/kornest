import { describe, expect, it, vi, beforeEach } from "vitest";
import mongoose from "mongoose";
import {
  classifyTaskStatus,
  recomputeProjectStats,
  refreshProjectStatsForTaskChange,
  statsFromTaskCounts,
  statsFromTaskStatuses,
} from "./projectStats";
import { Project, Task } from "../models";

vi.mock("../models", () => ({
  Task: {
    find: vi.fn(),
    distinct: vi.fn(),
  },
  Project: {
    findOne: vi.fn(),
    updateOne: vi.fn(),
  },
}));

describe("projectStats", () => {
  describe("classifyTaskStatus", () => {
    it("maps done to completed bucket", () => {
      expect(classifyTaskStatus("done")).toBe("done");
    });

    it("maps in-progress and review to inProgress bucket", () => {
      expect(classifyTaskStatus("in-progress")).toBe("inProgress");
      expect(classifyTaskStatus("review")).toBe("inProgress");
    });

    it("maps todo and unknown to todo bucket", () => {
      expect(classifyTaskStatus("todo")).toBe("todo");
      expect(classifyTaskStatus(undefined)).toBe("todo");
    });
  });

  describe("statsFromTaskCounts", () => {
    it("computes 50% progress for half completed", () => {
      expect(statsFromTaskCounts({ done: 5, inProgress: 3, todo: 2 })).toEqual({
        total: 10,
        completed: 5,
        inProgress: 3,
        todo: 2,
        progress: 50,
      });
    });

    it("returns zero progress when there are no tasks", () => {
      expect(statsFromTaskCounts({ done: 0, inProgress: 0, todo: 0 })).toEqual({
        total: 0,
        completed: 0,
        inProgress: 0,
        todo: 0,
        progress: 0,
      });
    });

    it("rounds progress to nearest integer", () => {
      expect(statsFromTaskCounts({ done: 1, inProgress: 0, todo: 2 }).progress).toBe(33);
    });
  });

  describe("statsFromTaskStatuses", () => {
    it("aggregates mixed task statuses", () => {
      expect(
        statsFromTaskStatuses(["done", "done", "in-progress", "review", "todo"])
      ).toEqual({
        total: 5,
        completed: 2,
        inProgress: 2,
        todo: 1,
        progress: 40,
      });
    });

    it("handles reopened task lowering completion", () => {
      const before = statsFromTaskStatuses(["done", "done", "todo"]);
      const after = statsFromTaskStatuses(["done", "todo", "todo"]);
      expect(before.progress).toBe(67);
      expect(after.progress).toBe(33);
    });
  });

  describe("recomputeProjectStats", () => {
    beforeEach(() => {
      vi.clearAllMocks();
    });

    it("persists aggregated stats and computed health on the project document", async () => {
      const projectId = new mongoose.Types.ObjectId().toString();
      (Task.find as any).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue([
          { status: "done" },
          { status: "in-progress" },
          { status: "todo" },
        ]),
      });
      (Project.findOne as any).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue({
          dueDate: null,
          lifecycleStatus: "Active",
          healthOverride: null,
        }),
      });
      (Project.updateOne as any).mockResolvedValue({ modifiedCount: 1 });

      await recomputeProjectStats(projectId);

      expect(Task.find).toHaveBeenCalledWith({ projectId });
      expect(Project.updateOne).toHaveBeenCalledWith(
        { _id: projectId },
        {
          $set: {
            progress: 33,
            stats: {
              total: 3,
              completed: 1,
              inProgress: 1,
              todo: 1,
            },
            computedHealth: "On Track",
            status: "On Track",
          },
        }
      );
    });

    it("recomputes both projects when a task moves", async () => {
      const oldProjectId = new mongoose.Types.ObjectId().toString();
      const newProjectId = new mongoose.Types.ObjectId().toString();
      (Task.find as any).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue([]),
      });
      (Project.findOne as any).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue({
          dueDate: null,
          lifecycleStatus: "Active",
          healthOverride: null,
        }),
      });
      (Project.updateOne as any).mockResolvedValue({ modifiedCount: 1 });

      await refreshProjectStatsForTaskChange(oldProjectId, newProjectId);

      expect(Project.updateOne).toHaveBeenCalledTimes(2);
      expect(Project.updateOne).toHaveBeenCalledWith(
        { _id: oldProjectId },
        expect.any(Object)
      );
      expect(Project.updateOne).toHaveBeenCalledWith(
        { _id: newProjectId },
        expect.any(Object)
      );
    });
  });
});
