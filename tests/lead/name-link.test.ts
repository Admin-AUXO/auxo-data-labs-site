import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import handler from "../../netlify/functions/lead.mts";

const LINKS = ["https://evil.example/pay", "HTTP://EVIL.EXAMPLE", "www.evil.example", "evil.example/pay", "pay@evil.example", "hxxp://evil", "evil\u3002example", "evil.\u200Bcom", "evil\u2024com", "192.0.2.7/pay"];

let mail: { to: string; html: string };
let subscriber: { firstName?: string; lastName?: string };

const apply = (name: string) =>
  handler(new Request("https://auxodata.com/api/lead", {
    method: "POST",
    body: JSON.stringify({ type: "application", name, email: "sara@example.com", website: "example.com", stage: "Seed" }),
  }));

beforeEach(() => {
  vi.stubGlobal("setTimeout", (fn: () => void) => fn());
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("PIPELINE_SHEET_ID", "");
  vi.stubEnv("SENTRY_DSN", "");
  vi.stubEnv("SEQUENZY_API_KEY", "key");
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    if (url.endsWith("/transactional/send") && body.to === "sara@example.com") mail = body;
    if (url.endsWith("/subscribers")) subscriber = body;
    return new Response("{}");
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("lead name", () => {
  it.each(LINKS.flatMap((link) => [link, `Sara ${link}`]))("keeps %s out of the confirmation and the subscriber", async (name) => {
    expect((await apply(name)).status).toBe(200);
    expect(mail.html).toContain("Thanks, there. Your application is in.");
    expect(subscriber.firstName).toBeUndefined();
    expect(subscriber.lastName).toBeUndefined();
  });

  it("caps a long first name", async () => {
    await apply("a".repeat(5000));
    expect(mail.html).toContain(`Thanks, ${"a".repeat(40)}. Your`);
    expect(subscriber.firstName).toBe("a".repeat(40));
  });

  it.each([["Sara Khan", "Sara", "Khan"], ["J.R. O'Neil", "J.R.", "O'Neil"], ["Zoë", "Zoë", undefined], ["محمد علي", "محمد", "علي"]])("still greets %s by name", async (name, first, last) => {
    await apply(name);
    expect(mail.html).toContain(`Thanks, ${first}. Your`);
    expect(subscriber.firstName).toBe(first);
    expect(subscriber.lastName).toBe(last);
  });
});
