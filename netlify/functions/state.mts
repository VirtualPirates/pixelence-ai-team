import type { Config } from "@netlify/functions";
import { authed, deny, okId, store } from "../lib/common.mts";

export default async (req: Request) => {
  if (!authed(req)) return deny();
  const s = store();
  if (req.method === "GET") {
    const settings = await s.get("settings", { type: "json" });
    const { blobs } = await s.list({ prefix: "chat-" });
    const chats: Record<string, unknown> = {};
    await Promise.all(blobs.map(async (b) => {
      const v: any = await s.get(b.key, { type: "json" });
      if (v?.msgs) chats[b.key.slice(5)] = v.msgs;
    }));
    return Response.json({ settings, chats });
  }
  let body: any;
  try { body = await req.json(); } catch { return Response.json({ error: "bad request" }, { status: 400 }); }
  const { key, data } = body || {};
  if (key === "_settings") {
    await s.setJSON("settings", {
      prompts: data?.prompts || {}, agency: String(data?.agency || ""),
      custom: Array.isArray(data?.custom) ? data.custom.slice(0, 60) : [], levels: data?.levels || {},
    });
  } else if (okId(key)) {
    if (data?.delete) { await s.delete("chat-" + key); await s.delete("brain-" + key); }
    else await s.setJSON("chat-" + key, { msgs: Array.isArray(data?.msgs) ? data.msgs.slice(-80) : [] });
  } else return Response.json({ error: "bad key" }, { status: 400 });
  return Response.json({ ok: true });
};

export const config: Config = { path: "/api/state", method: ["GET", "POST"] };
