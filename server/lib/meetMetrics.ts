import {
  Registry,
  Counter,
  Gauge,
  Histogram,
  collectDefaultMetrics,
} from "prom-client";

export const metricsRegister = new Registry();

collectDefaultMetrics({ register: metricsRegister, prefix: "nodejs_" });

export const meetActiveRooms = new Gauge({
  name: "meet_active_rooms",
  help: "Number of meeting rooms with at least one connected participant",
  registers: [metricsRegister],
});

export const meetActiveParticipants = new Gauge({
  name: "meet_active_participants",
  help: "Unique participants across all active meeting rooms",
  registers: [metricsRegister],
});

export const meetWorkersTotal = new Gauge({
  name: "meet_workers_total",
  help: "Running mediasoup worker processes",
  registers: [metricsRegister],
});

export const meetTransportsTotal = new Gauge({
  name: "meet_transports_total",
  help: "Open mediasoup WebRTC transports",
  registers: [metricsRegister],
});

export const meetProducersTotal = new Gauge({
  name: "meet_producers_total",
  help: "Active mediasoup producers",
  registers: [metricsRegister],
});

export const meetConsumersTotal = new Gauge({
  name: "meet_consumers_total",
  help: "Active mediasoup consumers",
  registers: [metricsRegister],
});

export const meetJoinTotal = new Counter({
  name: "meet_join_total",
  help: "Successful video meeting joins",
  labelNames: ["video_engine"] as const,
  registers: [metricsRegister],
});

export const meetJoinErrorsTotal = new Counter({
  name: "meet_join_errors_total",
  help: "Rejected or failed meeting joins",
  labelNames: ["reason"] as const,
  registers: [metricsRegister],
});

export const meetSessionDurationSeconds = new Histogram({
  name: "meet_session_duration_seconds",
  help: "Meeting session length when the last participant leaves",
  buckets: [30, 60, 300, 900, 1800, 3600, 7200],
  registers: [metricsRegister],
});

export const meetWorkerDiedTotal = new Counter({
  name: "meet_worker_died_total",
  help: "Mediasoup worker process crashes",
  registers: [metricsRegister],
});

export const meetSfuErrorsTotal = new Counter({
  name: "meet_sfu_errors_total",
  help: "SFU handler errors",
  labelNames: ["event"] as const,
  registers: [metricsRegister],
});

export const meetRecordingUploadTotal = new Counter({
  name: "meet_recording_upload_total",
  help: "Meeting recordings uploaded to org storage",
  registers: [metricsRegister],
});

export const meetRecordingUploadErrorsTotal = new Counter({
  name: "meet_recording_upload_errors_total",
  help: "Meeting recording upload failures",
  labelNames: ["reason"] as const,
  registers: [metricsRegister],
});

export type MediasoupStatsSnapshot = {
  workers: number;
  routers: number;
  transports: number;
  producers: number;
  consumers: number;
};

export type MeetSessionStatsSnapshot = {
  activeRooms: number;
  activeParticipants: number;
};

export function refreshMeetGauges(
  sfStats: MediasoupStatsSnapshot,
  sessionStats: MeetSessionStatsSnapshot
) {
  meetActiveRooms.set(sessionStats.activeRooms);
  meetActiveParticipants.set(sessionStats.activeParticipants);
  meetWorkersTotal.set(sfStats.workers);
  meetTransportsTotal.set(sfStats.transports);
  meetProducersTotal.set(sfStats.producers);
  meetConsumersTotal.set(sfStats.consumers);
}

export function recordMeetJoinSuccess(videoEngine: string) {
  meetJoinTotal.inc({ video_engine: videoEngine || "unknown" });
}

export function recordMeetJoinError(reason: string) {
  meetJoinErrorsTotal.inc({ reason: reason || "unknown" });
}

export function recordMeetSessionDuration(seconds: number) {
  if (seconds > 0) meetSessionDurationSeconds.observe(seconds);
}

export function recordMeetWorkerDied() {
  meetWorkerDiedTotal.inc();
}

export function recordMeetSfuError(event: string) {
  meetSfuErrorsTotal.inc({ event: event || "unknown" });
}

export function recordMeetRecordingUpload() {
  meetRecordingUploadTotal.inc();
}

export function recordMeetRecordingUploadError(reason: string) {
  meetRecordingUploadErrorsTotal.inc({ reason: reason || "unknown" });
}
