/**
 * Pro-rate leave entitlement for mid-year joiners.
 * FY starts at `fyStartMonth` (1=Jan … 12=Dec). Remaining months / 12 * totalDays.
 */
export function getFyStartMonth(orgSettings?: Record<string, unknown> | null): number {
  const raw = orgSettings?.leaveFyStartMonth ?? orgSettings?.fyStartMonth ?? 1;
  const month = Number(raw);
  if (!Number.isFinite(month) || month < 1 || month > 12) return 1;
  return Math.floor(month);
}

export function getFiscalYearBounds(asOf: Date, fyStartMonth: number): { fyStart: Date; fyEnd: Date } {
  const year = asOf.getFullYear();
  const month = asOf.getMonth() + 1; // 1-12
  const fyStartYear = month >= fyStartMonth ? year : year - 1;
  const fyStart = new Date(fyStartYear, fyStartMonth - 1, 1);
  const fyEnd = new Date(fyStartYear + 1, fyStartMonth - 1, 0); // last day of previous month next year
  fyEnd.setHours(23, 59, 59, 999);
  return { fyStart, fyEnd };
}

/** Remaining months in FY including the join month. */
export function remainingMonthsInFy(hireDate: Date, fyStartMonth: number, asOf = new Date()): number {
  const { fyStart, fyEnd } = getFiscalYearBounds(asOf, fyStartMonth);
  const hire = new Date(hireDate.getFullYear(), hireDate.getMonth(), hireDate.getDate());
  if (hire > fyEnd) return 0;
  const effective = hire < fyStart ? fyStart : hire;
  if (effective > fyEnd) return 0;

  const endMonth = fyEnd.getFullYear() * 12 + fyEnd.getMonth();
  const startMonth = effective.getFullYear() * 12 + effective.getMonth();
  return Math.max(0, endMonth - startMonth + 1);
}

export function proRateDays(policyTotalDays: number, hireDate: Date | null | undefined, fyStartMonth: number): number {
  if (!hireDate) return policyTotalDays;
  const months = remainingMonthsInFy(hireDate, fyStartMonth);
  if (months >= 12) return policyTotalDays;
  return Math.round((months / 12) * policyTotalDays * 2) / 2; // half-day precision
}
