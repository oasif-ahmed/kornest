import { useEffect, useState } from "react";
import { audioLevelAnalyzer } from "@/lib/audioLevelAnalyzer";

export function useParticipantAudioLevel(
  participantId: string,
  stream: MediaStream | null | undefined,
  enabled: boolean
): number {
  const [level, setLevel] = useState(0);

  useEffect(() => {
    return audioLevelAnalyzer.register(participantId, stream, enabled, setLevel);
  }, [participantId, stream, enabled]);

  return level;
}
