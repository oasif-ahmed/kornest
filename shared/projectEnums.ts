/** Shared planning-field enums for create, edit, filters, and API validation. */

export const PROJECT_PORTFOLIO_VALUES = [
  "Core Product",
  "Growth & Marketing",
  "Internal Tools",
] as const;
export type ProjectPortfolio = (typeof PROJECT_PORTFOLIO_VALUES)[number];

export const PROJECT_PHASE_VALUES = [
  "Planning",
  "Development",
  "Testing",
  "Launched",
] as const;
export type ProjectPhase = (typeof PROJECT_PHASE_VALUES)[number];

/** Canonical priorities — legacy "Urgent" normalizes to Critical. */
export const PROJECT_PRIORITY_VALUES = ["Low", "Medium", "High", "Critical"] as const;
export type ProjectPriority = (typeof PROJECT_PRIORITY_VALUES)[number];

export const PROJECT_EFFORT_VALUES = [
  "< 1 Month",
  "~3 Months",
  "~6 Months",
  "1 Year+",
] as const;
export type ProjectEffort = (typeof PROJECT_EFFORT_VALUES)[number];

export function normalizeProjectPortfolio(value?: string | null): ProjectPortfolio {
  if (value && (PROJECT_PORTFOLIO_VALUES as readonly string[]).includes(value)) {
    return value as ProjectPortfolio;
  }
  return "Core Product";
}

export function normalizeProjectPhase(value?: string | null): ProjectPhase {
  if (value && (PROJECT_PHASE_VALUES as readonly string[]).includes(value)) {
    return value as ProjectPhase;
  }
  return "Planning";
}

export function normalizeProjectPriority(value?: string | null): ProjectPriority {
  if (value === "Urgent") return "Critical";
  if (value && (PROJECT_PRIORITY_VALUES as readonly string[]).includes(value)) {
    return value as ProjectPriority;
  }
  return "Medium";
}

export function normalizeProjectEffort(value?: string | null): ProjectEffort {
  if (value && (PROJECT_EFFORT_VALUES as readonly string[]).includes(value)) {
    return value as ProjectEffort;
  }
  return "~3 Months";
}
