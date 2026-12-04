type MeetLogLevel = "debug" | "info" | "warn" | "error" | "fatal";

const LEVEL_RANK: Record<MeetLogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  fatal: 50,
};

function minLevel(): MeetLogLevel {
  const raw = process.env.MEET_LOG_LEVEL?.toLowerCase();
  if (raw && raw in LEVEL_RANK) return raw as MeetLogLevel;
  return process.env.NODE_ENV === "production" ? "info" : "debug";
}

function write(level: MeetLogLevel, event: string, fields: Record<string, unknown> = {}) {
  if (LEVEL_RANK[level] < LEVEL_RANK[minLevel()]) return;
  const line = JSON.stringify({
    level,
    event,
    time: new Date().toISOString(),
    ...fields,
  });
  if (level === "error" || level === "fatal") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const meetLogger = {
  debug: (event: string, fields?: Record<string, unknown>) => write("debug", event, fields),
  info: (event: string, fields?: Record<string, unknown>) => write("info", event, fields),
  warn: (event: string, fields?: Record<string, unknown>) => write("warn", event, fields),
  error: (event: string, fields?: Record<string, unknown>) => write("error", event, fields),
  fatal: (event: string, fields?: Record<string, unknown>) => write("fatal", event, fields),
};
