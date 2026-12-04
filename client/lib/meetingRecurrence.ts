export type RecurrenceFrequency = "daily" | "weekdays" | "weekly";

export interface MeetingRecurrence {
  frequency: RecurrenceFrequency;
  until?: string | null;
}

export function recurrenceLabel(frequency?: RecurrenceFrequency | null): string {
  switch (frequency) {
    case "daily":
      return "Daily";
    case "weekdays":
      return "Every weekday";
    case "weekly":
      return "Weekly";
    default:
      return "Recurring";
  }
}

export function isRecurrenceActiveOnDate(
  recurrence: MeetingRecurrence | undefined | null,
  date: Date,
  templateStartTime: string
): boolean {
  if (!recurrence?.frequency) return true;
  if (recurrence.until) {
    const until = new Date(recurrence.until);
    if (!Number.isNaN(until.getTime()) && date.getTime() > until.getTime()) {
      return false;
    }
  }

  const day = date.getDay(); // 0 = Sun
  if (recurrence.frequency === "daily") return true;
  if (recurrence.frequency === "weekdays") return day >= 1 && day <= 5;
  if (recurrence.frequency === "weekly") {
    const start = new Date(templateStartTime);
    if (Number.isNaN(start.getTime())) return true;
    return day === start.getDay();
  }
  return true;
}

/** Map the template start/end clock onto a given calendar day. */
export function getOccurrenceTimes(
  meeting: { startTime: string; endTime: string },
  onDate: Date = new Date()
): { start: Date; end: Date } {
  const start = new Date(meeting.startTime);
  const end = new Date(meeting.endTime);
  const duration = Math.max(end.getTime() - start.getTime(), 15 * 60 * 1000);

  const occStart = new Date(onDate);
  if (!Number.isNaN(start.getTime())) {
    occStart.setHours(
      start.getHours(),
      start.getMinutes(),
      start.getSeconds(),
      0
    );
  }
  return { start: occStart, end: new Date(occStart.getTime() + duration) };
}

export function getNextOccurrence(
  meeting: {
    startTime: string;
    endTime: string;
    isRecurring?: boolean;
    recurrence?: MeetingRecurrence | null;
  },
  from: Date = new Date()
): { start: Date; end: Date } | null {
  if (!meeting.isRecurring || !meeting.recurrence) {
    const start = new Date(meeting.startTime);
    const end = new Date(meeting.endTime);
    if (Number.isNaN(start.getTime())) return null;
    return { start, end: Number.isNaN(end.getTime()) ? start : end };
  }

  for (let i = 0; i < 370; i++) {
    const day = new Date(from);
    day.setHours(12, 0, 0, 0);
    day.setDate(day.getDate() + i);
    if (!isRecurrenceActiveOnDate(meeting.recurrence, day, meeting.startTime)) {
      continue;
    }
    const occ = getOccurrenceTimes(meeting, day);
    if (occ.end.getTime() >= from.getTime()) {
      return occ;
    }
  }
  return null;
}
