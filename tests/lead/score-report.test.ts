import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import handler from "../../netlify/functions/lead.mts";

const EVIL = "evil.example";
const valid = { type: "score", email: "sara@example.com", total: 45, weakest: "Data" };

let sent: { url: string; body: string }[];

const post = (lead: object) =>
  handler(new Request("https://auxodata.com/api/lead", { method: "POST", body: JSON.stringify(lead) }));
const mail = () => JSON.parse(sent.find((s) => s.url.endsWith("/transactional/send") && s.body.includes("auxo-score-report"))!.body);

beforeEach(() => {
  sent = [];
  vi.stubGlobal("setTimeout", (fn: () => void) => fn());
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("PIPELINE_SHEET_ID", "");
  vi.stubEnv("SENTRY_DSN", "");
  vi.stubEnv("SEQUENZY_API_KEY", "key");
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    sent.push({ url, body: String(init.body) });
    return new Response("{}");
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("score report", () => {
  it("ignores wording sent with the request", async () => {
    const res = await post({ ...valid, band: EVIL, bandLine: EVIL, why: EVIL, steps: [EVIL], good: EVIL });
    expect(res.status).toBe(200);
    expect(sent.map((s) => s.body).join()).not.toContain(EVIL);
  });

  it("writes the report from the score and the weakest area alone", async () => {
    expect((await post(valid)).status).toBe(200);
    expect(mail().subject).toBe("Your AUXO Score: 45/100 (Fragile)");
    expect(mail().html).toContain("AI is in use and the basics are forming.");
    expect(mail().html).toContain("Your first fix: Data");
    expect(mail().html).toContain("Pick the one source people paste into AI most");
    expect(mail().html).toContain("AI answers from your own data");
  });

  it.each([[0, "Critical"], [39, "Critical"], [40, "Fragile"], [60, "Stable"], [80, "Healthy"], [100, "Healthy"]])("puts %i in band %s", async (total, band) => {
    expect((await post({ ...valid, total })).status).toBe(200);
    expect(mail().subject).toBe(`Your AUXO Score: ${total}/100 (${band})`);
  });

  it.each([
    { total: "x.com" }, { total: "45" }, { total: -1 }, { total: 101 }, { total: 4.5 }, { total: null }, { total: [] },
    { weakest: EVIL }, { weakest: "constructor" }, { weakest: undefined }, { weakest: ["Data"] },
  ])("rejects %j and sends nothing", async (bad) => {
    expect((await post({ ...valid, ...bad })).status).toBe(400);
    expect(sent).toHaveLength(0);
  });
});
