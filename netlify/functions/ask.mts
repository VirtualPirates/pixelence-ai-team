import type { Config } from "@netlify/functions";
import { authed, deny, okId, store } from "../lib/common.mts";
import { llm, llmError } from "../lib/llm.mts";

export default async (req: Request) => {
  if (!authed(req)) return deny();
  let body: any;
  try { body = await req.json(); } catch { return Response.json({ error: "bad request" }, { status: 400 }); }
  const { bot, system, messages, json } = body || {};
  if (!okId(bot) || !Array.isArray(messages) || !messages.length) return Response.json({ error: "bad request" }, { status: 400 });

  const b: any = await store().get("brain-" + bot, { type: "json" });
  const sys = String(system || "").slice(0, 14000) +
    (b?.brain ? "\n\nTUMHARA BRAIN (ye tumne founder aur ab tak ke kaam se seekha hai. Isse hamesha follow karo):\n" + b.brain : "");
  const msgs = [
    { role: "system", content: sys },
    ...messages.slice(-24).map((m: any) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content || "").slice(0, 12000) })),
  ];

  let res: Response;
  try { res = await llm({ messages: msgs, json: !!json, stream: !json }); }
  catch (e: any) { return Response.json({ error: e.message }, { status: 500 }); }
  if (!res.ok) { const e = await llmError(res); return Response.json({ error: e.error }, { status: e.status }); }

  if (json) {
    const j: any = await res.json();
    const c = String(j.choices?.[0]?.message?.content || "{}");
    let data: any = {};
    try { data = JSON.parse(c); } catch { try { data = JSON.parse((c.match(/\{[\s\S]*\}/) || ["{}"])[0]); } catch {} }
    return Response.json({ data });
  }
  return new Response(res.body, { headers: { "content-type": "text/event-stream", "cache-control": "no-cache" } });
};

export const config: Config = { path: "/api/ask", method: "POST" };
