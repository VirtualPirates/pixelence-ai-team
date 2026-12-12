import { env } from "./common.mts";

export function llmConf() {
  return {
    base: (env("LLM_BASE_URL") || "https://api.groq.com/openai/v1").replace(/\/$/, ""),
    key: env("LLM_API_KEY") || env("GROQ_API_KEY"),
  };
}

export async function llm(opts: { messages: { role: string; content: string }[]; json?: boolean; stream?: boolean; max?: number }) {
  const base = env("LLM_BASE_URL") || "https://api.groq.com/openai/v1";
  const key = env("LLM_API_KEY") || env("GROQ_API_KEY");
  const model = env("LLM_MODEL") || "llama-3.3-70b-versatile";
  if (!key) throw new Error("AI key set nahi hai. Netlify mein LLM_API_KEY environment variable daalo aur redeploy karo.");
  return fetch(base.replace(/\/$/, "") + "/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + key },
    body: JSON.stringify({
      model,
      messages: opts.messages,
      stream: !!opts.stream,
      temperature: 0.7,
      max_tokens: opts.max || 2048,
      ...(opts.json ? { response_format: { type: "json_object" } } : {}),
    }),
  });
}

export async function llmError(res: Response) {
  let t = "";
  try { t = (await res.json())?.error?.message || ""; } catch {}
  if (res.status === 429) return { status: 429, error: "AI ki free limit abhi poori ho gayi. 1 minute baad try karo." };
  if (res.status === 401) return { status: 502, error: "AI key galat hai. Netlify mein LLM_API_KEY check karo." };
  return { status: 502, error: "AI error: " + (t || res.status) };
}
