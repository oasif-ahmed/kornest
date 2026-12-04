/**
 * Built-in document templates (TipTap JSON).
 * Used by TemplatePicker → createDoc({ template, content, ... }).
 */

export type DocTemplateId =
  | "prd"
  | "tech-spec"
  | "meeting-notes"
  | "rfc"
  | "sprint-retro";

export interface DocTemplate {
  id: DocTemplateId;
  label: string;
  description: string;
  icon: string;
  category: "planning" | "specs" | "general";
  defaultTitle: string;
  tags: string[];
  content: Record<string, unknown>;
}

function text(value: string) {
  return { type: "text", text: value };
}

function heading(level: 1 | 2 | 3, value: string) {
  return {
    type: "heading",
    attrs: { level },
    content: [text(value)],
  };
}

function paragraph(value = "") {
  return value
    ? { type: "paragraph", content: [text(value)] }
    : { type: "paragraph" };
}

function bulletList(...items: string[]) {
  return {
    type: "bulletList",
    content: items.map((item) => ({
      type: "listItem",
      content: [paragraph(item)],
    })),
  };
}

function taskList(...items: string[]) {
  return {
    type: "taskList",
    content: items.map((item) => ({
      type: "taskItem",
      attrs: { checked: false },
      content: [paragraph(item)],
    })),
  };
}

function divider() {
  return { type: "horizontalRule" };
}

function doc(...blocks: Record<string, unknown>[]) {
  return { type: "doc", content: blocks };
}

export const DOC_TEMPLATES: DocTemplate[] = [
  {
    id: "prd",
    label: "Product Requirements (PRD)",
    description: "Problem, goals, requirements, milestones, and success metrics.",
    icon: "📋",
    category: "planning",
    defaultTitle: "Product Requirements Document",
    tags: ["prd", "product"],
    content: doc(
      heading(2, "Overview"),
      paragraph("What are we building and why now?"),
      heading(2, "Problem statement"),
      paragraph("Describe the user/business problem this product solves."),
      heading(2, "Goals & non-goals"),
      bulletList("Goal 1", "Goal 2", "Non-goal 1"),
      heading(2, "Users & personas"),
      paragraph("Who is this for? Primary and secondary users."),
      heading(2, "Requirements"),
      heading(3, "Must have"),
      bulletList("Requirement A", "Requirement B"),
      heading(3, "Nice to have"),
      bulletList("Requirement C"),
      heading(2, "Success metrics"),
      bulletList("Metric — target — how measured"),
      heading(2, "Milestones"),
      taskList("Discovery complete", "MVP scoped", "Launch ready"),
      heading(2, "Open questions"),
      bulletList("Question 1", "Question 2"),
      heading(2, "Risks & mitigations"),
      paragraph("Capture known risks and owners.")
    ),
  },
  {
    id: "tech-spec",
    label: "Technical Spec",
    description: "Architecture, APIs, data model, edge cases, and rollout plan.",
    icon: "⚙️",
    category: "specs",
    defaultTitle: "Technical Specification",
    tags: ["spec", "engineering"],
    content: doc(
      heading(2, "Summary"),
      paragraph("One-paragraph description of the change."),
      heading(2, "Context & background"),
      paragraph("Link related PRDs, tickets, and prior decisions."),
      heading(2, "Proposed design"),
      heading(3, "Architecture"),
      paragraph("Components, data flow, and boundaries."),
      heading(3, "APIs / contracts"),
      bulletList("Endpoint or event — request — response"),
      heading(3, "Data model"),
      paragraph("New or changed fields, indexes, migrations."),
      heading(2, "Edge cases"),
      bulletList("Case 1", "Case 2"),
      heading(2, "Security & permissions"),
      paragraph("Authz rules, tenancy, sensitive data."),
      heading(2, "Rollout & migration"),
      taskList("Feature flag", "Backfill", "Monitoring"),
      heading(2, "Testing plan"),
      bulletList("Unit", "Integration", "Manual QA"),
      heading(2, "Open questions"),
      bulletList("Question 1")
    ),
  },
  {
    id: "meeting-notes",
    label: "Meeting Notes",
    description: "Agenda, attendees, notes, decisions, and action items.",
    icon: "🗒️",
    category: "planning",
    defaultTitle: "Meeting Notes",
    tags: ["meeting", "notes"],
    content: doc(
      heading(2, "Meeting details"),
      bulletList("Date:", "Attendees:", "Facilitator:"),
      heading(2, "Agenda"),
      bulletList("Topic 1", "Topic 2", "Topic 3"),
      divider(),
      heading(2, "Notes"),
      paragraph("Capture discussion points here…"),
      heading(2, "Decisions"),
      bulletList("Decision 1"),
      heading(2, "Action items"),
      taskList("Owner — action — due date", "Owner — action — due date"),
      heading(2, "Follow-ups"),
      paragraph("Next meeting / async follow-up.")
    ),
  },
  {
    id: "rfc",
    label: "RFC / Decision Log",
    description: "Options considered, decision, rationale, and consequences.",
    icon: "🧭",
    category: "specs",
    defaultTitle: "RFC — Decision",
    tags: ["rfc", "decision"],
    content: doc(
      heading(2, "Status"),
      paragraph("Proposed | Accepted | Rejected | Superseded"),
      heading(2, "Context"),
      paragraph("Why is a decision needed now?"),
      heading(2, "Decision"),
      paragraph("State the chosen approach clearly."),
      heading(2, "Options considered"),
      heading(3, "Option A"),
      bulletList("Pros", "Cons"),
      heading(3, "Option B"),
      bulletList("Pros", "Cons"),
      heading(2, "Rationale"),
      paragraph("Why this option won."),
      heading(2, "Consequences"),
      bulletList("Technical", "Product", "Ops"),
      heading(2, "Follow-up work"),
      taskList("Update docs", "Implement change", "Communicate to team")
    ),
  },
  {
    id: "sprint-retro",
    label: "Sprint Retro",
    description: "Went well, improve, action items, and experiment for next sprint.",
    icon: "🔁",
    category: "planning",
    defaultTitle: "Sprint Retrospective",
    tags: ["retro", "sprint"],
    content: doc(
      heading(2, "Sprint"),
      bulletList("Sprint #: ", "Dates: ", "Participants: "),
      heading(2, "What went well"),
      bulletList("Item 1", "Item 2"),
      heading(2, "What could improve"),
      bulletList("Item 1", "Item 2"),
      heading(2, "Puzzles / questions"),
      bulletList("Open question"),
      heading(2, "Action items"),
      taskList("Owner — action", "Owner — action"),
      heading(2, "Experiment for next sprint"),
      paragraph("One small change to try next sprint.")
    ),
  },
];

export function getDocTemplate(id: string): DocTemplate | undefined {
  return DOC_TEMPLATES.find((t) => t.id === id);
}
