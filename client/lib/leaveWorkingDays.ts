/** Client-side working-day count excluding weekends and optional holiday date keys (yyyy-MM-dd). */
export function calculateWorkingDays(
  start: Date,
  end: Date,
  holidayKeys?: Set<string> | string[]
): number {
  const holidays = holidayKeys instanceof Set ? holidayKeys : new Set(holidayKeys ?? []);
  let count = 0;
  const cur = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const last = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  while (cur <= last) {
    const day = cur.getDay();
    if (day !== 0 && day !== 6) {
      const key = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, "0")}-${String(cur.getDate()).padStart(2, "0")}`;
      if (!holidays.has(key)) count++;
    }
    cur.setDate(cur.getDate() + 1);
  }
  return count;
}

export function toDateKey(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
