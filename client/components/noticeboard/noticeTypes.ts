import type { NoticeType } from "@shared/api";

export const NOTICE_TYPES: { value: NoticeType; label: string }[] = [
  { value: "general", label: "General" },
  { value: "hr", label: "HR" },
  { value: "policy", label: "Policy" },
  { value: "emergency", label: "Emergency" },
  { value: "event", label: "Event" },
  { value: "recognition", label: "Recognition" },
  { value: "compliance", label: "Compliance" },
  { value: "maintenance", label: "Maintenance" },
];

export type NoticeTemplateKey =
  | "blank"
  | "policy"
  | "emergency"
  | "event"
  | "recognition"
  | "maintenance"
  | "hr"
  | "compliance";

export const NOTICE_TEMPLATES: Record<
  NoticeTemplateKey,
  { label: string; titlePlaceholder: string; content: string; noticeType?: NoticeType }
> = {
  blank: {
    label: "Blank Notice",
    titlePlaceholder: "Title of announcement…",
    content: "",
  },
  policy: {
    label: "Policy Update",
    titlePlaceholder: "Policy Update: [Policy Name / Subject]",
    noticeType: "policy",
    content:
      "<h2>📋 Summary & Purpose</h2><p>Briefly describe the updated policy or operational procedure and why this change is being introduced.</p><h2>Key Changes</h2><ul><li><strong>Key Change 1:</strong> Overview of updated rule or procedure.</li><li><strong>Key Change 2:</strong> Details regarding scope and affected team members.</li></ul><h2>📅 Effective Date & Scope</h2><p>This policy takes effect on <strong>[Date]</strong> and applies to <strong>[All Staff / Specific Departments]</strong>.</p><h2>Action Required</h2><p>Please review the policy documentation and click <strong>Acknowledge</strong> below by <strong>[Deadline Date]</strong>.</p>",
  },
  emergency: {
    label: "Emergency Alert",
    titlePlaceholder: "EMERGENCY ALERT: [Critical Incident / Alert]",
    noticeType: "emergency",
    content:
      "<h2>🚨 Critical Alert Overview</h2><p><strong>Incident Summary:</strong> Describe the emergency, safety notice, or urgent operational disruption in detail.</p><h2>Immediate Actions Required</h2><ul><li><strong>Step 1:</strong> Primary safety or operational action required immediately.</li><li><strong>Step 2:</strong> Follow official communication updates on this channel.</li></ul><h2>Impact & Scope</h2><p><strong>Affected Systems/Locations:</strong> [List affected tools, offices, or regions]</p><p><strong>Expected Duration:</strong> [Estimated time to resolution / Next update expected at HH:MM]</p><h2>Emergency Contacts</h2><p>For urgent assistance, reach out directly to <strong>[Contact Person/Team]</strong> at <strong>[Phone / Channel]</strong>.</p>",
  },
  event: {
    label: "Event Announcement",
    titlePlaceholder: "Event: [Event Title] - [Date]",
    noticeType: "event",
    content:
      "<h2>🎉 Event Announcement</h2><p>We are excited to invite you to <strong>[Event Name]</strong>!</p><h2>📍 Event Details</h2><ul><li><strong>Date & Time:</strong> [e.g. Friday, Aug 15 at 3:00 PM EST]</li><li><strong>Location / Link:</strong> [Office Room / Meeting Link]</li><li><strong>Hosted By:</strong> [Team / Host Name]</li></ul><h2>Agenda</h2><ul><li><strong>Welcome & Intro:</strong> [Brief detail]</li><li><strong>Main Presentation / Activity:</strong> [Brief detail]</li><li><strong>Q&A & Social:</strong> [Brief detail]</li></ul><h2>RSVP Instructions</h2><p>Please confirm your attendance by clicking the link below or replying by <strong>[RSVP Date]</strong>.</p>",
  },
  recognition: {
    label: "Team Recognition",
    titlePlaceholder: "Shoutout: Recognizing [Team / Person Name]!",
    noticeType: "recognition",
    content:
      "<h2>⭐ Team Recognition & Shoutout</h2><p>We would like to give a special recognition to <strong>[Name / Team]</strong> for their outstanding contributions to <strong>[Project / Milestone]</strong>!</p><h2>Key Accomplishments</h2><ul><li><strong>Major Impact:</strong> What was achieved and why it matters.</li><li><strong>Core Values Shown:</strong> Teamwork, innovation, and dedication.</li></ul><h2>Join Us in Celebrating</h2><p>Please drop a message of congratulations and thanks to <strong>[Name / Team]</strong>!</p>",
  },
  maintenance: {
    label: "System Maintenance",
    titlePlaceholder: "Scheduled Maintenance: [System / Service Name]",
    noticeType: "maintenance",
    content:
      "<h2>🔧 Scheduled Maintenance Notice</h2><p>Please be advised that <strong>[System / Service Name]</strong> will undergo scheduled maintenance for system upgrades and performance improvements.</p><h2>Maintenance Window</h2><ul><li><strong>Start Time:</strong> [Date & Time]</li><li><strong>End Time:</strong> [Date & Time]</li><li><strong>Expected Downtime:</strong> [e.g. 30-45 minutes]</li></ul><h2>Service Impact</h2><p>During this window, access to <strong>[Affected Services]</strong> may be intermittently unavailable. Please save your work prior to the maintenance period.</p><h2>Contact & Support</h2><p>If you encounter unexpected issues after the maintenance window, contact <strong>[IT / DevOps Support]</strong>.</p>",
  },
  hr: {
    label: "HR & People Update",
    titlePlaceholder: "HR Update: [Subject / Welcome New Team Member]",
    noticeType: "hr",
    content:
      "<h2>👋 HR & People Announcement</h2><p>We have an important HR update regarding <strong>[Benefits / Open Enrollment / New Hires / Office Guidelines]</strong>.</p><h2>Announcement Details</h2><p>Provide detailed information about the HR initiative or announcement here.</p><h2>Next Steps for Employees</h2><ul><li>Review updated guidelines or enrollment materials.</li><li>Submit required forms or selections by <strong>[Deadline Date]</strong>.</li></ul><h2>Questions & Support</h2><p>Contact the HR team at <strong>[HR Email / Channel]</strong> for any questions or support.</p>",
  },
  compliance: {
    label: "Compliance & Audit",
    titlePlaceholder: "Compliance Notice: [Regulation / Training Title]",
    noticeType: "compliance",
    content:
      "<h2>🛡️ Mandatory Compliance Announcement</h2><p>This is a required compliance update regarding <strong>[Topic / Regulation / Annual Security Training]</strong>.</p><h2>Requirements & Guidelines</h2><ul><li><strong>Requirement 1:</strong> Complete required module or review policy documentation.</li><li><strong>Deadline:</strong> <strong>[Compliance Deadline Date]</strong></li></ul><h2>Acknowledgement Required</h2><p>All employees are required to review this notice and click <strong>Acknowledge</strong> below upon completion.</p>",
  },
};

export function applyNoticeTypeDefaults(
  type: NoticeType,
  setters: {
    setPriority: (p: "normal" | "urgent") => void;
    setActionRequired: (v: boolean) => void;
    setTags: (fn: (prev: string[]) => string[]) => void;
  }
) {
  switch (type) {
    case "policy":
    case "compliance":
      setters.setActionRequired(true);
      setters.setTags((prev) => (prev.includes("Policy") ? prev : [...prev, "Policy"]));
      break;
    case "emergency":
      setters.setPriority("urgent");
      setters.setActionRequired(true);
      break;
    case "event":
      setters.setTags((prev) => (prev.includes("Event") ? prev : [...prev, "Event"]));
      break;
    case "hr":
      setters.setTags((prev) => (prev.includes("HR") ? prev : [...prev, "HR"]));
      break;
    case "maintenance":
      setters.setTags((prev) => (prev.includes("Maintenance") ? prev : [...prev, "Maintenance"]));
      break;
    default:
      break;
  }
}

export function isHtmlContentEmpty(html: string): boolean {
  const stripped = html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();
  return !stripped;
}

