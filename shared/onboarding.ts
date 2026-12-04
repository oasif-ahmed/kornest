/** Core onboarding steps — backlog → sprint → board flow */
export const ONBOARDING_CORE_STEPS = [
  "welcome",
  "backlog",
  "sprint",
  "board",
  "invite",
] as const;

export type OnboardingCoreStep = (typeof ONBOARDING_CORE_STEPS)[number];

/** Optional steps shown when plan includes the module */
export const ONBOARDING_OPTIONAL_STEPS = [
  "optional_chat",
  "optional_meeting",
  "optional_notice",
  "optional_leave",
] as const;

export type OnboardingOptionalStep = (typeof ONBOARDING_OPTIONAL_STEPS)[number];

export type OnboardingStep = OnboardingCoreStep | OnboardingOptionalStep | "done";

export interface OnboardingProgress {
  currentStep: OnboardingStep;
  completedSteps: string[];
  dismissedAt?: string | null;
  createdTaskIds?: string[];
  createdSprintId?: string | null;
  sampleTasksUsed?: boolean;
}

export interface OnboardingState {
  completed: boolean;
  isOwner: boolean;
  progress: OnboardingProgress;
}

export const SAMPLE_BACKLOG_TASKS = [
  {
    title: "Define team priorities",
    description: "Agree on what matters most this cycle.",
    priority: "high" as const,
    type: "task" as const,
    status: "todo" as const,
  },
  {
    title: "Review product backlog",
    description: "Groom and refine upcoming work items.",
    priority: "medium" as const,
    type: "task" as const,
    status: "todo" as const,
  },
  {
    title: "Plan first sprint goal",
    description: "Set a clear objective for the upcoming sprint.",
    priority: "medium" as const,
    type: "task" as const,
    status: "todo" as const,
  },
];

export function buildOnboardingStepOrder(
  hasModule: (module: string) => boolean
): OnboardingStep[] {
  const optional: OnboardingOptionalStep[] = [];
  if (hasModule("chat")) optional.push("optional_chat");
  if (hasModule("rooms")) optional.push("optional_meeting");
  if (hasModule("noticeboard")) optional.push("optional_notice");
  if (hasModule("leave")) optional.push("optional_leave");
  return [...ONBOARDING_CORE_STEPS, ...optional, "done"];
}

export function stepLabel(step: OnboardingStep): string {
  switch (step) {
    case "welcome":
      return "Welcome";
    case "backlog":
      return "Backlog";
    case "sprint":
      return "Sprint";
    case "board":
      return "Board";
    case "invite":
      return "Invite";
    case "optional_chat":
      return "Chat";
    case "optional_meeting":
      return "Meetings";
    case "optional_notice":
      return "Notices";
    case "optional_leave":
      return "Leave";
    case "done":
      return "Done";
    default:
      return step;
  }
}
