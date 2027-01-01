import { generateKeyPairSync } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import handler from "../../netlify/functions/lead.mts";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const lead = { type: "application", name: "Sara <b>Khan</b>", email: "sara@example.com", website: "example.com", stage: "Seed", number: "Monthly revenue" };

let sheetStatuses: number[];
let alertStatus: number;
let appends: number;
let mails: { to: string; html: string }[];
let reports: string[];

const post = () => handler(new Request("https://auxodata.com/api/lead", { method: "POST", body: JSON.stringify(lead) }));
const alerts = () => mails.filter((m) => m.to === "ajay@auxodata.com");

beforeEach(() => {
  sheetStatuses = [];
  alertStatus = 200;
  appends = 0;
  mails = [];
  reports = [];
  vi.stubGlobal("setTimeout", (fn: () => void) => fn());
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("PIPELINE_SHEET_ID", "sheet");
  vi.stubEnv("SEQUENZY_API_KEY", "key");
  vi.stubEnv("GOOGLE_SERVICE_ACCOUNT", JSON.stringify({ client_email: "a@b.c", private_key: privateKey.export({ type: "pkcs8", format: "pem" }) }));
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url.includes("oauth2.googleapis.com")) return Response.json({ access_token: "t" });
    if (url.includes("sheets.googleapis.com")) return new Response("{}", { status: sheetStatuses[appends++] ?? 200 });
    if (url.includes("/envelope/")) reports.push(String(init.body));
    if (url.includes("/transactional/send")) {
      const mail = JSON.parse(String(init.body));
      mails.push(mail);
      return new Response("{}", { status: mail.to === "ajay@auxodata.com" ? alertStatus : 200 });
    }
    return new Response("{}");
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("lead sheet failure", () => {
  it("writes once and sends no alert when the sheet works", async () => {
    expect((await post()).status).toBe(200);
    expect(appends).toBe(1);
    expect(alerts()).toHaveLength(0);
  });

  it("retries once and sends no alert when the retry works", async () => {
    sheetStatuses = [503, 200];
    expect((await post()).status).toBe(200);
    expect(appends).toBe(2);
    expect(alerts()).toHaveLength(0);
  });

  it("alerts with the escaped lead when both writes fail", async () => {
    sheetStatuses = [503, 503];
    expect((await post()).status).toBe(200);
    expect(appends).toBe(2);
    expect(alerts()).toHaveLength(1);
    expect(alerts()[0].html).toContain("sara@example.com");
    expect(alerts()[0].html).toContain("Monthly revenue");
    expect(alerts()[0].html).toContain("Sara &lt;b&gt;Khan&lt;/b&gt;");
  });

  it("still answers the visitor when the alert fails too", async () => {
    sheetStatuses = [503, 503];
    alertStatus = 500;
    const res = await post();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, emailed: true });
  });

  it("reports the failed write and the failed alert without the lead's details", async () => {
    vi.stubEnv("SENTRY_DSN", "https://abc@o1.ingest.example.com/42");
    sheetStatuses = [503, 503];
    alertStatus = 500;
    expect((await post()).status).toBe(200);
    expect(reports).toHaveLength(2);
    expect(reports.join()).toContain('"endpoint":"lead-sheet"');
    expect(reports.join()).toContain('"endpoint":"lead-alert"');
    expect(reports.join()).not.toMatch(/sara|khan/i);
  });
});
