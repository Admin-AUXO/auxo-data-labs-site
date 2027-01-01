import { randomUUID } from "node:crypto";

const TIMEOUT_MS = 2000;

const redact = (message: string) =>
  message
    .replace(/[^\s@"'<>]+@[^\s@"'<>]+/g, "[email]")
    .replace(/https?:\/\/\S+/g, "[url]")
    .replace(/[\w+/=-]{20,}/g, "[id]")
    .slice(0, 200);

export async function report(where: string, error: unknown) {
  console.error(String(error));
  if (!process.env.SENTRY_DSN) return;
  try {
    const dsn = new URL(process.env.SENTRY_DSN);
    const type = error instanceof Error ? error.name : "Error";
    const value = error instanceof SyntaxError ? "unreadable JSON" : redact(error instanceof Error ? error.message : String(error));
    const id = randomUUID().replaceAll("-", "");
    const event = JSON.stringify({
      event_id: id,
      timestamp: Date.now() / 1000,
      platform: "node",
      level: "error",
      environment: process.env.CONTEXT ?? "production",
      tags: { function: where },
      fingerprint: [where, type, value],
      exception: { values: [{ type, value }] },
    });
    await fetch(`${dsn.origin}/api${dsn.pathname}/envelope/`, {
      method: "POST",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        "Content-Type": "application/x-sentry-envelope",
        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${dsn.username}`,
      },
      body: `${JSON.stringify({ event_id: id })}\n${JSON.stringify({ type: "event", length: Buffer.byteLength(event) })}\n${event}\n`,
    });
  } catch {
    console.error("sentry report failed");
  }
}
