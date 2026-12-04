export interface MeetingSessionRecord {
  id: string;
  meetingId?: string;
  roomId: string;
  meetingTitle: string;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
  participantCount: number;
  videoEngine: string;
}

export function formatSessionDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function parseSessionDateDay(dateStr: string): string {
  try {
    return new Date(dateStr).getDate().toString().padStart(2, "0");
  } catch {
    return "--";
  }
}

export function parseSessionDateMonth(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleString("en-US", { month: "short" }).toUpperCase();
  } catch {
    return "---";
  }
}

import {
  getNextOccurrence,
  isRecurrenceActiveOnDate,
  type MeetingRecurrence,
} from "@/lib/meetingRecurrence";

export function isMeetingJoinable(meeting: {
  endTime: string;
  startTime?: string;
  status?: string;
  isRecurring?: boolean;
  recurrence?: MeetingRecurrence | null;
}): boolean {
  if (meeting.status === "ended" && !meeting.isRecurring) return false;

  if (meeting.isRecurring) {
    if (meeting.status === "ended") return false;
    const until = meeting.recurrence?.until;
    if (until) {
      const untilDate = new Date(until);
      if (!Number.isNaN(untilDate.getTime()) && Date.now() > untilDate.getTime()) {
        return false;
      }
    }
    // Standing series: joinable on matching days (same meeting link every occurrence)
    return isRecurrenceActiveOnDate(
      meeting.recurrence,
      new Date(),
      meeting.startTime || meeting.endTime
    );
  }

  const endMs = new Date(meeting.endTime).getTime();
  if (Number.isNaN(endMs)) return true;
  return Date.now() < endMs;
}

export function isMeetingUpcoming(meeting: {
  endTime: string;
  startTime?: string;
  status?: string;
  isRecurring?: boolean;
  recurrence?: MeetingRecurrence | null;
}): boolean {
  if (meeting.isRecurring) {
    return isMeetingJoinable(meeting) || !!getNextOccurrence(meeting);
  }
  return isMeetingJoinable(meeting);
}

export function formatSessionTimeRange(startedAt: string, endedAt: string): string {
  const start = new Date(startedAt).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const end = new Date(endedAt).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${start} - ${end}`;
}
