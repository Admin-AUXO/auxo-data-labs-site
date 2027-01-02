import { FOCUS } from "../../src/lib/auxo-score/cards.ts";
import { BANDS } from "../../src/lib/auxo-score/scoring.ts";
import type { Dimension } from "../../src/lib/auxo-score/types.ts";

const SITE = "https://auxodata.com";
const BOOKING = "https://calendar.app.google/aJmnvMS2uBbYPCgC7";

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

const LINK = /[a-z][a-z\d+.-]*:\/\/|[\p{L}\p{M}\p{N}\p{S}_-][.\u3002][\p{L}\p{M}]{2,}|\d{1,3}(?:\.\d{1,3}){3}/iu;
const hasLink = (text: string) => LINK.test(text.normalize("NFKC").replace(/\p{Cf}/gu, ""));

export function splitName(name: unknown) {
  const full = String(name ?? "").trim().slice(0, 120);
  if (hasLink(full)) return { first: "", last: "" };
  const [first, ...rest] = full.split(/\s+/);
  return { first: first.slice(0, 40), last: rest.join(" ") };
}

const button = (href: string, text: string) =>
  `<p style="margin:28px 0"><a href="${href}" style="background:#a3e635;color:#0a0a0a;text-decoration:none;font-weight:700;padding:13px 22px;border-radius:999px;display:inline-block">${esc(text)}</a></p>`;

const shell = (preview: string, inner: string) => `<!doctype html><html><body style="margin:0;background:#f4f4f2">
<span style="display:none;max-height:0;overflow:hidden">${esc(preview)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f2"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px">
<tr><td style="padding:32px 32px 8px;font-family:Arial,Helvetica,sans-serif;font-weight:800;letter-spacing:0.18em;font-size:13px;color:#0a0a0a">AUXO</td></tr>
<tr><td style="padding:8px 32px 32px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#222">${inner}</td></tr>
</table>
<p style="font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#777;margin:18px 0 0">AUXO Data Labs · Dubai Internet City, UAE · <a href="${SITE}" style="color:#777">auxodata.com</a></p>
</td></tr></table></body></html>`;

export function scoreReport(total: number, weakest: Dimension) {
  const band = BANDS.find((b) => total >= b.min)!;
  const focus = FOCUS[weakest];
  const apply = `${SITE}/apply/?${new URLSearchParams({ band: band.name.toLowerCase(), score: String(total) })}`;
  const steps = focus.steps.map((s) => `<li style="margin:0 0 8px">${esc(s)}</li>`).join("");
  const inner = `<h1 style="font-size:26px;line-height:1.2;margin:0 0 6px;color:#0a0a0a">Your AUXO Score: ${total}/100</h1>
<p style="margin:0 0 20px;color:#555">Band: <b style="color:#0a0a0a">${band.name}</b></p>
<p style="margin:0 0 20px">${esc(band.line)}</p>
<h2 style="font-size:18px;margin:28px 0 8px;color:#0a0a0a">Your first fix: ${weakest}</h2>
<p style="margin:0 0 14px">${esc(focus.why)}</p>
<ol style="margin:0 0 14px;padding-left:20px">${steps}</ol>
<p style="margin:0;color:#555"><b style="color:#0a0a0a">What good looks like:</b> ${esc(focus.good)}</p>
<h2 style="font-size:18px;margin:32px 0 8px;color:#0a0a0a">Want a second pair of eyes?</h2>
<p style="margin:0">Apply for a data diagnostic: 30 minutes with Vignesh or Ajay. Bring the one number you don't trust, and leave with what to fix first. No charge.</p>
${button(apply, "Apply for a data diagnostic")}
<p style="margin:0;color:#555">Questions about your result? Reply to this email. We read every reply.</p>`;
  return {
    subject: `Your AUXO Score: ${total}/100 (${band.name})`,
    preview: `Your first fix is ${weakest}. Here's where to start.`,
    html: shell("Your result and where to start.", inner),
  };
}

export function applicationConfirmation(a: { name?: string }) {
  const first = esc(splitName(a.name).first || "there");
  const inner = `<h1 style="font-size:24px;line-height:1.25;margin:0 0 18px;color:#0a0a0a">Thanks, ${first}. Your application is in.</h1>
<p style="margin:0 0 14px">Here's what happens next:</p>
<ol style="margin:0 0 18px;padding-left:20px">
<li style="margin:0 0 8px"><b>Pick a time</b> if you haven't already. Choose any open 30-minute slot.</li>
<li style="margin:0 0 8px"><b>We read your application</b> before the call. We reply within one business day. If it isn't a fit, we'll say so.</li>
<li style="margin:0 0 8px"><b>The call:</b> we learn your business, your customers and your data, then propose a path. No price on the call.</li>
<li style="margin:0"><b>Next steps in writing</b> within 3 business days, whether or not you work with us.</li>
</ol>
${button(BOOKING, "Pick a time")}
<p style="margin:0;color:#555">Anything to add before we talk? Just reply to this email.</p>`;
  return {
    subject: "Your data diagnostic application is in",
    preview: "What happens next, and how to pick a time.",
    html: shell("What happens next, and how to pick a time.", inner),
  };
}

const INBOUND_COLUMNS = ["Received (UTC)", "Type", "Name", "Email", "Website", "Size or stage", "Number", "Score", "Band", "Tool", "Newsletter", "UTM source", "UTM medium", "UTM campaign", "UTM content", "Stage", "Page"];

export function leadAlert(row: string[]) {
  const lines = INBOUND_COLUMNS.map((label, i) => `<li style="margin:0 0 6px"><b style="color:#0a0a0a">${label}:</b> ${esc(row[i] || "-")}</li>`).join("");
  const preview = "Two tries failed. Add this row to the Inbound tab by hand.";
  return {
    subject: "A website lead did not reach the Inbound tab",
    preview,
    html: shell(preview, `<h1 style="font-size:24px;line-height:1.25;margin:0 0 18px;color:#0a0a0a">Add this lead by hand</h1>
<p style="margin:0 0 14px">Writing to the pipeline sheet failed twice. The details are below, in column order.</p>
<ul style="margin:0;padding-left:20px">${lines}</ul>`),
  };
}

type Nurture = { total: number | string; band: string; left: number | null; cap: number };

const spotsLine = (n: Nurture) =>
  typeof n.left === "number"
    ? n.left > 0
      ? `<b>${n.left} of ${n.cap} places</b> are left this week.`
      : "This week is full, so we'll offer you a slot next week."
    : "Places are limited each week.";

const tagged = (path: string, content: string, extra: Record<string, string> = {}) =>
  `${SITE}${path}?${new URLSearchParams({ ...extra, utm_source: "email", utm_medium: "nurture", utm_campaign: `nurture-${content}` })}`;

const nurtureClose = (n: Nurture, content: string) =>
  `<p style="margin:24px 0 0">A data diagnostic is 30 minutes with Vignesh or Ajay. Bring the one number you don't trust, and leave with what to fix first. No charge. ${spotsLine(n)}</p>
${button(tagged("/apply/", content, { band: n.band.toLowerCase(), score: String(n.total) }), "Apply for a data diagnostic")}`;

const readLink = (path: string, content: string, text: string) =>
  `<p style="margin:18px 0"><a href="${tagged(path, content)}" style="color:#0a0a0a;font-weight:700">${esc(text)} →</a></p>`;

export function nurture(step: 1 | 2 | 3, n: Nurture) {
  if (step === 1) {
    const inner = `<p style="margin:0 0 14px">Hi,</p>
<p style="margin:0 0 14px">You took the AUXO Score a couple of days ago and came out <b>${esc(n.band)}</b>. Here's one idea worth five minutes.</p>
<h2 style="font-size:19px;margin:22px 0 8px;color:#0a0a0a">Why AI pilots stall, even with Claude or ChatGPT</h2>
<p style="margin:0 0 14px">Most AI pilots don't stall on the model. They stall because two teams bring two different numbers for the same thing, and nobody trusts the report the AI is reading from. The post covers three questions to ask your leadership team before you spend on AI.</p>
${readLink("/blog/your-ai-assistant-is-not-the-hard-part/", "business", "Read the post")}
${nurtureClose(n, "business")}`;
    return { subject: "Before you spend on AI, ask these three questions", preview: "Why most AI pilots stall, and it isn't the model.", html: shell("Why most AI pilots stall, and it isn't the model.", inner) };
  }
  if (step === 2) {
    const inner = `<p style="margin:0 0 14px">Hi,</p>
<p style="margin:0 0 14px">If someone on your team would be the one to build it, this one's for them.</p>
<h2 style="font-size:19px;margin:22px 0 8px;color:#0a0a0a">Beyond the model: what an AI set-up needs</h2>
<p style="margin:0 0 14px">Often the model can do part of the job. The hard part is the data it reads, the systems it connects to, the rules on what it may do, who approves its work, and who keeps it running. The post is the checklist we use before building any agent.</p>
${readLink("/blog/the-model-is-the-easy-part/", "technical", "Read the checklist")}
${nurtureClose(n, "technical")}`;
    return { subject: "The checklist we use before building any agent", preview: "Data, systems, rules, approvals, upkeep.", html: shell("Data, systems, rules, approvals, upkeep.", inner) };
  }
  const inner = `<p style="margin:0 0 14px">Hi,</p>
<p style="margin:0 0 14px">Here's what happens on a data diagnostic.</p>
<ol style="margin:0 0 14px;padding-left:20px">
<li style="margin:0 0 8px"><b>You apply.</b> Five questions, including the one number you don't trust today. We read every application before the call.</li>
<li style="margin:0 0 8px"><b>We talk for 30 minutes.</b> Vignesh or Ajay learns how your business runs, where your data lives and where it lets you down. No slides, no pitch, no price on the call.</li>
<li style="margin:0 0 8px"><b>You get next steps in writing</b> within 3 business days: what to fix first, and what not to buy yet. They're yours, whether or not you work with us.</li>
<li style="margin:0"><b>If there's work worth doing,</b> a fixed price follows in writing. If we're not the right fit, we say so.</li>
</ol>
${nurtureClose(n, "founder-review")}
<p style="margin:0;color:#555">This is the last email about your Score result. After this, you'll only hear from us if you asked for the newsletter.</p>`;
  return { subject: "What happens on a data diagnostic", preview: "30 minutes, then written next steps.", html: shell("30 minutes, then written next steps.", inner) };
}
