import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import spots from "../../netlify/functions/spots.mts";
import { report } from "../../netlify/lib/report.mts";

let sent: { url: string; init: RequestInit }[];
const event = () => JSON.parse(String(sent[0].init.body).split("\n")[2]);

beforeEach(() => {
  sent = [];
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("SENTRY_DSN", "https://abc@o1.ingest.example.com/42");
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    sent.push({ url, init });
    return new Response("{}");
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("report", () => {
  it("posts one event to the project with the key in the header", async () => {
    await report("pay", new Error("sheet read 500"));
    expect(sent[0].url).toBe("https://o1.ingest.example.com/api/42/envelope/");
    expect(new Headers(sent[0].init.headers).get("X-Sentry-Auth")).toContain("sentry_key=abc");
    expect(event().exception.values).toEqual([{ type: "Error", value: "sheet read 500" }]);
    expect(event().tags).toEqual({ function: "pay" });
    const [, item, payload] = String(sent[0].init.body).split("\n");
    expect(JSON.parse(item).length).toBe(Buffer.byteLength(payload));
  });

  it("removes emails, links and long ids", async () => {
    await report("pay", new Error("no row for sara@example.com at https://a.b/c?d=e with cs_live_a1b2c3d4e5f6g7h8i9"));
    expect(event().exception.values[0].value).toBe("no row for [email] at [url] with [id]");
  });

  it("never sends the text of a JSON error", async () => {
    await report("pay", new SyntaxError('Unexpected token, "private stuff" is not valid JSON'));
    expect(String(sent[0].init.body)).not.toContain("private stuff");
  });

  it("sends nothing without a DSN and survives Sentry being down", async () => {
    vi.stubEnv("SENTRY_DSN", "");
    await report("pay", new Error("x"));
    expect(sent).toHaveLength(0);
    vi.stubEnv("SENTRY_DSN", "https://abc@o1.ingest.example.com/42");
    vi.stubGlobal("fetch", async () => Promise.reject(new Error("down")));
    await expect(report("pay", new Error("x"))).resolves.toBeUndefined();
  });

  it("reports an unreachable lead sheet and still answers", async () => {
    vi.stubEnv("PIPELINE_SHEET_ID", "");
    const res = await spots();
    expect(await res.json()).toEqual({ cap: 10, left: null });
    expect(event().tags).toEqual({ function: "spots" });
  });
});
