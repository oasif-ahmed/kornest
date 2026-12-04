import { describe, expect, it } from "vitest";
import { normalizeLabelName, taskHasAnyLabel } from "./taskLabels";

describe("normalizeLabelName", () => {
  it("trims and lowercases", () => {
    expect(normalizeLabelName("  Tech Debt  ")).toBe("tech debt");
  });

  it("collapses whitespace", () => {
    expect(normalizeLabelName("platform   api")).toBe("platform api");
  });
});

describe("taskHasAnyLabel", () => {
  it("passes when no filter selected", () => {
    expect(taskHasAnyLabel([], [])).toBe(true);
    expect(taskHasAnyLabel(["a"], [])).toBe(true);
  });

  it("requires at least one matching label", () => {
    expect(taskHasAnyLabel(["a", "b"], ["b"])).toBe(true);
    expect(taskHasAnyLabel(["a"], ["b"])).toBe(false);
    expect(taskHasAnyLabel(undefined, ["b"])).toBe(false);
  });
});
