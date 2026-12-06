import crypto from "node:crypto";

export interface ApiLogEvent {
  level: "info" | "warn" | "error";
  requestId: string;
  method: string;
  path: string;
  status: number;
  durationMs: number;
  error?: string;
  timestamp: string;
}

const REDACT_KEYS = /password|secret|token|apikey|authorization|cookie|database_url/i;

export function sanitizeLogMeta(meta: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (REDACT_KEYS.test(k)) {
      clean[k] = "[REDACTED]";
    } else if (typeof v === "string" && v.length > 240) {
      clean[k] = `${v.slice(0, 240)}…`;
    } else {
      clean[k] = v;
    }
  }
  return clean;
}

export function createRequestId(): string {
  return crypto.randomBytes(6).toString("hex");
}

export function logApiEvent(event: Omit<ApiLogEvent, "timestamp">): void {
  if (process.env.NODE_ENV === "test") return;

  const entry: ApiLogEvent = {
    ...event,
    timestamp: new Date().toISOString(),
  };

  const line = JSON.stringify(entry);
  if (event.level === "error") {
    console.error(line);
  } else if (event.level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }
}

export function captureServerException(
  err: unknown,
  context: { requestId: string; method: string; path: string; status: number },
): void {
  const message = err instanceof Error ? err.message : String(err);
  logApiEvent({
    level: context.status >= 500 ? "error" : "warn",
    requestId: context.requestId,
    method: context.method,
    path: context.path,
    status: context.status,
    durationMs: 0,
    error: message.slice(0, 300),
  });
}
