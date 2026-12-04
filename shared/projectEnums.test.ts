import { describe, expect, it } from "vitest";
import {
  normalizeProjectEffort,
  normalizeProjectPhase,
  normalizeProjectPortfolio,
  normalizeProjectPriority,
  PROJECT_EFFORT_VALUES,
  PROJECT_PHASE_VALUES,
  PROJECT_PORTFOLIO_VALUES,
  PROJECT_PRIORITY_VALUES,
} from "../shared/projectEnums";

describe("projectEnums", () => {
  it("exposes shared planning enums", () => {
    expect(PROJECT_PORTFOLIO_VALUES).toContain("Core Product");
    expect(PROJECT_PHASE_VALUES).toContain("Development");
    expect(PROJECT_PRIORITY_VALUES).toEqual(["Low", "Medium", "High", "Critical"]);
    expect(PROJECT_EFFORT_VALUES).toContain("~3 Months");
  });

  it("normalizes legacy Urgent priority to Critical", () => {
    expect(normalizeProjectPriority("Urgent")).toBe("Critical");
    expect(normalizeProjectPriority("High")).toBe("High");
    expect(normalizeProjectPriority("nope")).toBe("Medium");
  });

  it("falls back to defaults for unknown portfolio/phase/effort", () => {
    expect(normalizeProjectPortfolio("Custom")).toBe("Core Product");
    expect(normalizeProjectPhase("Ship")).toBe("Planning");
    expect(normalizeProjectEffort("forever")).toBe("~3 Months");
  });
});
