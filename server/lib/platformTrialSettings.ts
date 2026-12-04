import { PlatformSettings } from "../models";
import {
  MAX_TRIAL_LENGTH_DAYS,
  MIN_TRIAL_LENGTH_DAYS,
  TRIAL_LENGTH_DAYS,
} from "../constants/plans";

export function clampTrialLengthDays(value: unknown): number {
  const days = Math.floor(Number(value));
  if (!Number.isFinite(days)) return TRIAL_LENGTH_DAYS;
  return Math.max(MIN_TRIAL_LENGTH_DAYS, Math.min(MAX_TRIAL_LENGTH_DAYS, days));
}

/** Platform-configured Business trial length for new signups. */
export async function getConfiguredTrialLengthDays(): Promise<number> {
  const settings = await PlatformSettings.findById("global").lean();
  if (settings?.trialLengthDays == null) return TRIAL_LENGTH_DAYS;
  return clampTrialLengthDays(settings.trialLengthDays);
}
