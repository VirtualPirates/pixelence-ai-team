import type { Config } from "@netlify/functions";
import { authed, deny, okId, store } from "../lib/common.mts";
import { learnBot } from "../lib/brain.mts";

export default async (req: Request) => {
  if (!authed(req)) return deny();
  const s = store();
  if (req.method === "GET") {
    const bot = new URL(req.url).searchParams.get("bot");
    if (!okId(bot)) return Response.json({ error: "bad bot" }, { status: 400 });
    const doc: any = (await s.get("brain-" + bot, { type: "json" })) || {};
    return Response.json({ brain: doc.brain || "", updated: doc.updated || null, log: doc.log || [] });
  }
  let body: any;
  try { body = await req.json(); } catch { return Response.json({ error: "bad request" }, { status: 400 }); }
  const { bot, brain, action } = body || {};
  if (!okId(bot)) return Response.json({ error: "bad bot" }, { status: 400 });
  if (action === "learn") {
    try { return Response.json(await learnBot(bot)); }
    catch (e: any) { return Response.json({ error: e.message }, { status: 502 }); }
  }
  const doc: any = (await s.get("brain-" + bot, { type: "json" })) || {};
  await s.setJSON("brain-" + bot, { ...doc, brain: String(brain || "").slice(0, 8000), updated: new Date().toISOString() });
  return Response.json({ ok: true });
};

export const config: Config = { path: "/api/brain", method: ["GET", "POST"] };
