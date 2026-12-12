import type { Config } from "@netlify/functions";
import { store } from "../lib/common.mts";
import { getSeen, markSeen, searchLeads } from "../lib/leads.mts";

export default async (req: Request) => {
  let body: any;
  try { body = await req.json(); } catch { return Response.json({ error: "bad request" }, { status: 400 }); }
  const s = store();
  const action = body?.action;
  try {
    if (action === "search") {
      const limit = Math.max(1, Math.min(150, Number(body.limit) || 20));
      const res = await searchLeads({ location: String(body.location || ""), tags: body.tags, limit, category: String(body.category || "").slice(0, 60) });
      let leads = res.leads;
      if (body.onlyNew) { const seen = await getSeen(); leads = leads.filter((l) => !seen.has(l.id)); }
      leads = leads.slice(0, limit);
      await markSeen(leads.map((l) => l.id));
      return Response.json({ area: res.area, found: res.total, leads });
    }
    if (action === "save_search") {
      const list: any[] = ((await s.get("lead-searches", { type: "json" })) as any)?.list || [];
      const item = {
        id: "s" + Date.now().toString(36),
        label: String(body.label || `${body.category} in ${body.location}`).slice(0, 100),
        category: String(body.category || "").slice(0, 60), location: String(body.location || "").slice(0, 100),
        tags: Array.isArray(body.tags) ? body.tags.slice(0, 6) : [], perDay: Math.max(1, Math.min(50, Number(body.perDay) || 10)),
      };
      list.push(item);
      await s.setJSON("lead-searches", { list: list.slice(-20) });
      return Response.json({ ok: true, item, list });
    }
    if (action === "list_searches") {
      return Response.json({ list: ((await s.get("lead-searches", { type: "json" })) as any)?.list || [] });
    }
    if (action === "delete_search") {
      const list: any[] = ((await s.get("lead-searches", { type: "json" })) as any)?.list || [];
      const left = body.id === "all" ? [] : list.filter((x) => x.id !== body.id);
      await s.setJSON("lead-searches", { list: left });
      return Response.json({ ok: true, list: left });
    }
    return Response.json({ error: "unknown action" }, { status: 400 });
  } catch (e: any) {
    return Response.json({ error: e.message || "Lead search fail ho gaya" }, { status: 502 });
  }
};

export const config: Config = { path: "/api/leads", method: "POST" };
