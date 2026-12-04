import { describe, expect, it } from "vitest";
import { isEffectivelyBlocked, wouldCreateDependencyCycle } from "./taskDependencies";

describe("isEffectivelyBlocked", () => {
  it("is true when flag or blockers present", () => {
    expect(isEffectivelyBlocked({ isBlocked: true })).toBe(true);
    expect(isEffectivelyBlocked({ blockedBy: ["aaaaaaaaaaaaaaaaaaaaaaaa"] })).toBe(true);
    expect(isEffectivelyBlocked({ isBlocked: false, blockedBy: [] })).toBe(false);
  });
});

describe("wouldCreateDependencyCycle", () => {
  const graph: Record<string, string[]> = {
    a: ["b"],
    b: ["c"],
    c: [],
  };

  it("allows acyclic links", async () => {
    // c blocked by a: a→b→c, adding c→a would cycle; c→ nothing new from empty is fine
    await expect(
      wouldCreateDependencyCycle("c", [], (id) => graph[id] || [])
    ).resolves.toBe(false);
    // a blocked by c: c has no blockers → ok
    await expect(
      wouldCreateDependencyCycle("a", ["c"], (id) => graph[id] || [])
    ).resolves.toBe(false);
  });

  it("detects self-reference", async () => {
    await expect(
      wouldCreateDependencyCycle("a", ["a"], (id) => graph[id] || [])
    ).resolves.toBe(true);
  });

  it("detects transitive cycle", async () => {
    // a is blocked by b; if we set b blockedBy a → cycle
    await expect(
      wouldCreateDependencyCycle("b", ["a"], (id) => graph[id] || [])
    ).resolves.toBe(true);
  });
});
