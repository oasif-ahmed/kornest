export interface MeetVideoEffectsPolicy {
  recommendOff: boolean;
  reason: string | null;
}

export function getMeetVideoEffectsPolicy(participantCount: number): MeetVideoEffectsPolicy {
  const cores = typeof navigator !== "undefined" ? navigator.hardwareConcurrency ?? 8 : 8;
  const lowPower = cores < 4;
  const largeMeeting = participantCount >= 10;

  if (largeMeeting) {
    return {
      recommendOff: true,
      reason:
        "Background effects are disabled in large meetings (10+ people) to keep video smooth.",
    };
  }
  if (lowPower) {
    return {
      recommendOff: true,
      reason: "Background effects may reduce performance on this device.",
    };
  }
  return { recommendOff: false, reason: null };
}

export function shouldAllowMeetVideoEffects(participantCount: number): boolean {
  return !getMeetVideoEffectsPolicy(participantCount).recommendOff;
}
