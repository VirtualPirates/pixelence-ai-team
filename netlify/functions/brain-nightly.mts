import type { Config } from "@netlify/functions";
import { DEFAULT_BOTS, store } from "../lib/common.mts";
import { learnBot } from "../lib/brain.mts";

// Nightly brain update. Runs every 5 minutes between 1:30 and 3:30 AM IST
// (20:00-21:55 UTC). Each run updates the next few bots within the 30 s limit,
// so every bot (and every bot HR created) is updated once per night.
export default async () => {
  const start = Date.now();
  const s = store();
  const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10); // IST date of this night
  const cur: any = (await s.get("nightly", { type: "json" })) || {};
  let idx = cur.date === today ? cur.idx || 0 : 0;
  const results: any[] = cur.date === today ? cur.results || [] : [];
  const settings: any = (await s.get("settings", { type: "json" })) || {};
  const ids = [...DEFAULT_BOTS, ...((settings.custom || []).map((b: any) => b.id).filter((x: any) => typeof x === "string"))];
  while (idx < ids.length && Date.now() - start < 18000) {
    const id = ids[idx];
    try { results.push(await learnBot(id)); }
    catch (e: any) { results.push({ id, error: String(e?.message || e) }); }
    idx++;
    await s.setJSON("nightly", { date: today, idx, results });
  }
  console.log(`nightly ${today}: ${idx}/${ids.length}`);
};

export const config: Config = { schedule: "*/5 20-21 * * *" };
