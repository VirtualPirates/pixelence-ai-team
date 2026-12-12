import { env } from "./common.mts";

export function llmConf() {
  return {
    base: (env("LLM_BASE_URL") || "https://api.groq.com/openai/v1").replace(/\/$/, ""),
    key: env("LLM_API_KEY") || env("GROQ_API_KEY"),
  };
}

// Models change often (Groq retires old ones). Instead of one fixed name, read the live
// list from the provider and pick the best chat model that is available right now.
const CHAT_PREF = [/gpt-oss-120b/, /llama-4-maverick/, /llama-3\.3-70b/, /kimi-k2/, /qwen3?-?.*(235|72|32)b/, /deepseek/, /llama-4-scout/, /gpt-oss-20b/, /llama.*70b/, /llama-3\.1-8b/, /gemma/];
const NOT_CHAT = /whisper|guard|tts|playai|orpheus|compound|distil|vision|embed|audio|safety/i;
let cache: { at: number; ids: string[] } | null = null;
const bad = new Set<string>();

async function liveModels(): Promise<string[]> {
  if (cache && Date.now() - cache.at < 6 * 3600e3) return cache.ids;
  const { base, key } = llmConf();
  try {
    const r = await fetch(base + "/models", { headers: { authorization: "Bearer " + key } });
    if (r.ok) {
      const j: any = await r.json();
      const ids = (j.data || []).filter((m: any) => m.active !== false).map((m: any) => String(m.id));
      cache = { at: Date.now(), ids };
      return ids;
    }
  } catch {}
  return [];
}

export async function pickModel(kind: "chat" | "stt" = "chat"): Promise<string> {
  const ids = (await liveModels()).filter((m) => !bad.has(m));
  if (kind === "stt") {
    const want = env("LLM_STT_MODEL");
    if (want && (!ids.length || ids.includes(want))) return want;
    return ids.find((m) => /whisper-large-v3-turbo/.test(m)) || ids.find((m) => /whisper/.test(m)) || "whisper-large-v3-turbo";
  }
  const want = env("LLM_MODEL");
  if (want && !bad.has(want) && (!ids.length || ids.includes(want))) return want;
  const chat = ids.filter((m) => !NOT_CHAT.test(m));
  for (const re of CHAT_PREF) { const hit = chat.find((m) => re.test(m)); if (hit) return hit; }
  return chat[0] || want || "openai/gpt-oss-120b";
}

export async function llm(opts: { messages: { role: string; content: string }[]; json?: boolean; stream?: boolean; max?: number }) {
  const { base, key } = llmConf();
  if (!key) throw new Error("AI key set nahi hai. Netlify mein LLM_API_KEY environment variable daalo aur redeploy karo.");
  let json = !!opts.json;
  let res: Response | null = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const model = await pickModel("chat");
    res = await fetch(base + "/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + key },
      body: JSON.stringify({
        model,
        messages: opts.messages,
        stream: !!opts.stream,
        temperature: 0.7,
        max_tokens: opts.max || 2048,
        ...(json ? { response_format: { type: "json_object" } } : {}),
      }),
    });
    if (res.ok) return res;
    const text = await res.clone().text().catch(() => "");
    if (res.status === 404 || /does not exist|decommissioned|deprecated|not found|no access/i.test(text)) {
      bad.add(model); cache = null; continue; // model retired: try the next best one
    }
    if (res.status === 400 && json && /response_format|json/i.test(text)) { json = false; continue; } // model without JSON mode
    return res;
  }
  return res as Response;
}

export async function llmError(res: Response) {
  let t = "";
  try { t = (await res.json())?.error?.message || ""; } catch {}
  if (res.status === 429) return { status: 429, error: "AI ki free limit abhi poori ho gayi. 1 minute baad try karo." };
  if (res.status === 401) return { status: 502, error: "AI key galat hai. Netlify mein LLM_API_KEY check karo." };
  return { status: 502, error: "AI error: " + (t || res.status) };
}
