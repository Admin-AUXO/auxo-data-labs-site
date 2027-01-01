import { WEEKLY_CAP, readInbound, spotsLeft } from "../lib/services.mts";
import { report } from "../lib/report.mts";

export default async () => {
  const headers = { "Content-Type": "application/json", "Cache-Control": "public, max-age=300" };
  try {
    return new Response(JSON.stringify({ cap: WEEKLY_CAP, left: spotsLeft(await readInbound()) }), { headers });
  } catch (e) {
    await report("spots", e);
    return new Response(JSON.stringify({ cap: WEEKLY_CAP, left: null }), { headers });
  }
};

export const config = { path: "/api/spots" };
