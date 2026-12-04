import { useMemo } from "react";
import { Participant } from "@/components/meetings/VideoGrid";

export function hasLiveScreenVideo(stream: MediaStream | null | undefined): boolean {
  if (!stream) return false;
  const track = stream.getVideoTracks()[0];
  return !!track && track.readyState === "live" && track.enabled;
}

export interface UseMeetingParticipantsOptions {
  enabled: boolean;
  remoteParticipants: Participant[];
  localParticipant: Participant;
  reactions: Record<string, { emoji: string; timestamp: number; id: string }[]>;
  activeSpeakerId: string | null;
  pinnedParticipantId: string | null;
  skipSpeakerReorder?: boolean;
}

export function useMeetingParticipants({
  enabled,
  remoteParticipants,
  localParticipant,
  reactions,
  activeSpeakerId,
  pinnedParticipantId,
  skipSpeakerReorder = false,
}: UseMeetingParticipantsOptions): Participant[] {
  return useMemo(() => {
    if (!enabled) return [];

    const combined: Participant[] = [localParticipant, ...remoteParticipants];
    const dedupedMap = new Map<string, Participant>();

    for (const p of combined) {
      const existing = dedupedMap.get(p.id);
      const participantWithReaction = {
        ...p,
        reactions: reactions[p.id] || [],
        ...(p.isScreenShare && !hasLiveScreenVideo(p.screenStream)
          ? { isScreenShare: false, screenStream: null }
          : {}),
      };
      if (!existing) {
        dedupedMap.set(p.id, participantWithReaction);
      } else if (p.isLocal && !existing.isLocal) {
        dedupedMap.set(p.id, participantWithReaction);
      } else if (!p.isLocal) {
        const existingHasStream = !!existing.stream?.getTracks().some((t) => t.readyState === "live");
        const nextHasStream = !!participantWithReaction.stream?.getTracks().some(
          (t) => t.readyState === "live"
        );
        if (nextHasStream || !existingHasStream) {
          dedupedMap.set(p.id, participantWithReaction);
        }
      }
    }

    let finalParticipants = Array.from(dedupedMap.values());

    if (activeSpeakerId && !pinnedParticipantId && !skipSpeakerReorder) {
      const speakerIndex = finalParticipants.findIndex((p) => p.id === activeSpeakerId);
      if (speakerIndex > 0) {
        const speaker = finalParticipants[speakerIndex];
        finalParticipants.splice(speakerIndex, 1);
        finalParticipants.unshift(speaker);
      }
    }

    return finalParticipants;
  }, [
    enabled,
    remoteParticipants,
    localParticipant,
    reactions,
    activeSpeakerId,
    pinnedParticipantId,
    skipSpeakerReorder,
  ]);
}

export function findActiveScreenSharer(participants: Participant[]): Participant | undefined {
  return (
    participants.find((p) => !p.isLocal && hasLiveScreenVideo(p.screenStream)) ||
    participants.find((p) => !p.isLocal && p.isScreenShare && hasLiveScreenVideo(p.screenStream))
  );
}
