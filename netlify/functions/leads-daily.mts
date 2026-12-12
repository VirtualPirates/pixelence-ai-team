import type { Config } from "@netlify/functions";
import { store } from "../lib/common.mts";
import { getSeen, leadsMarkdown, markSeen, searchLeads } from "../lib/leads.mts";

// Daily new leads: every 10 minutes between 8:30 and 11:20 AM IST (03:00-05:50 UTC),
// each run handles the next saved search, so all saved searches run once a day.
export default async () => {
  const start = Date.now();
  const s = store();
  const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
  const list: any[] = ((await s.get("lead-searches", { type: "json" })) as any)?.list || [];
  if (!list.length) return;
  const st: any = (await s.get("leads-daily", { type: "json" })) || {};
  let idx = st.date === today ? st.idx || 0 : 0;
  while (idx < list.length && Date.now() - start < 15000) {
    const q = list[idx];
    let text = "";
    let leads: any[] = [];
    try {
      const res = await searchLeads({ location: q.location, tags: q.tags, limit: q.perDay, category: q.category });
      const seen = await getSeen();
      leads = res.leads.filter((l) => !seen.has(l.id)).slice(0, q.perDay);
      await markSeen(leads.map((l) => l.id));
      text = leads.length
        ? `**Aaj ke naye leads: ${q.label}** (${leads.length})\n\n${leadsMarkdown(leads)}\n\nInhe kisi bot ko bhejna ho to likho, jaise: "ye leads Sales bot ko forward karo".`
        : `**${q.label}**: aaj koi naya lead nahi mila. Saare available leads pehle hi de diye gaye hain.`;
    } catch (e: any) {
      text = `**${q.label}**: aaj search nahi ho paya (${e.message}).`;
    }
    const chat: any = (await s.get("chat-leads", { type: "json" })) || { msgs: [] };
    const d = new Date(Date.now() + 5.5 * 3600e3);
    chat.msgs.push({ role: "assistant", who: "leads", text, leads, ts: Date.now(), t: d.toISOString().slice(11, 16), daily: true });
    await s.setJSON("chat-leads", chat);
    idx++;
    await s.setJSON("leads-daily", { date: today, idx });
  }
};

export const config: Config = { schedule: "*/10 3-5 * * *" };
