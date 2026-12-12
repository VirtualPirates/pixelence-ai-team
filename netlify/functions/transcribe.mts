import type { Config } from "@netlify/functions";
import { env } from "../lib/common.mts";
import { llmConf, llmError } from "../lib/llm.mts";

// Voice message -> text, with Whisper on Groq (same API key as the bots).
export default async (req: Request) => {
  const type = (req.headers.get("content-type") || "audio/webm").split(";")[0].trim();
  const buf = await req.arrayBuffer();
  if (!buf.byteLength) return Response.json({ error: "Khali recording" }, { status: 400 });
  if (buf.byteLength > 5.5 * 1024 * 1024) return Response.json({ error: "Recording bahut lambi hai, 5 minute se chhoti rakho" }, { status: 413 });
  const { base, key } = llmConf();
  if (!key) return Response.json({ error: "AI key set nahi hai (LLM_API_KEY)" }, { status: 500 });
  const ext = /mp4|m4a|aac/.test(type) ? "m4a" : /ogg/.test(type) ? "ogg" : /mpeg|mp3/.test(type) ? "mp3" : /wav/.test(type) ? "wav" : "webm";
  const fd = new FormData();
  fd.append("file", new Blob([buf], { type }), "voice." + ext);
  fd.append("model", env("LLM_STT_MODEL") || "whisper-large-v3-turbo");
  fd.append("response_format", "json");
  fd.append("prompt", "Hinglish baatcheet: Hindi aur English mix. Agency, Instagram, reels, clients, website, ads.");
  const r = await fetch(base + "/audio/transcriptions", { method: "POST", headers: { authorization: "Bearer " + key }, body: fd });
  if (!r.ok) { const e = await llmError(r); return Response.json({ error: e.error }, { status: e.status }); }
  const j: any = await r.json();
  return Response.json({ text: String(j.text || "").trim() });
};

export const config: Config = { path: "/api/transcribe", method: "POST" };
