/** Browser console logs for meeting recording (filter DevTools by `meet.recording`). */
const PREFIX = "[meet.recording]";

function write(
  level: "log" | "warn" | "error",
  event: string,
  fields?: Record<string, unknown>
) {
  const line = { event, time: new Date().toISOString(), ...fields };
  console[level](PREFIX, line);
}

export const meetRecordingLog = {
  info: (event: string, fields?: Record<string, unknown>) => write("log", event, fields),
  warn: (event: string, fields?: Record<string, unknown>) => write("warn", event, fields),
  error: (event: string, fields?: Record<string, unknown>) => write("error", event, fields),
};
