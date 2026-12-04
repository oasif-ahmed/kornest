import mongoose from "mongoose";
import { HolidayCalendar } from "../models/HolidayCalendar";

/** Count weekdays between start and end (inclusive), optionally excluding holiday dates. */
export function calculateWorkingDays(
  start: Date,
  end: Date,
  holidayDates?: Set<string> | string[]
): number {
  const holidays = holidayDates instanceof Set
    ? holidayDates
    : new Set(holidayDates ?? []);

  let count = 0;
  const cur = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const last = new Date(end.getFullYear(), end.getMonth(), end.getDate());

  while (cur <= last) {
    const day = cur.getDay();
    if (day !== 0 && day !== 6) {
      const key = toDateKey(cur);
      if (!holidays.has(key)) count++;
    }
    cur.setDate(cur.getDate() + 1);
  }
  return count;
}

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export async function getOrgHolidayKeys(
  organizationId: mongoose.Types.ObjectId,
  start?: Date,
  end?: Date
): Promise<Set<string>> {
  const filter: Record<string, unknown> = { organizationId };
  if (start && end) {
    filter.date = { $gte: start, $lte: end };
  }
  const holidays = await HolidayCalendar.find(filter).select("date").lean();
  return new Set(
    holidays.map((h) => toDateKey(new Date(h.date)))
  );
}

export async function calculateOrgWorkingDays(
  organizationId: mongoose.Types.ObjectId,
  start: Date,
  end: Date
): Promise<number> {
  const holidays = await getOrgHolidayKeys(organizationId, start, end);
  return calculateWorkingDays(start, end, holidays);
}
