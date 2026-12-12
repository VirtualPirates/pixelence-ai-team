import { store } from "./common.mts";
import { llm } from "./llm.mts";

const BRAIN_SYS = `Tum ek AI bot ke "brain keeper" ho. Tumhe bot ka purana brain aur nayi baatcheet milegi. Inse ek updated brain banao.

Brain mein sirf wo baatein rakho jo aage bhi kaam aayengi:
- founder ki pasand, napasand aur feedback (jaise "captions chhote chahiye", "Hinglish mein likho")
- clients, unke business, projects aur deadlines
- brand tone, colors, pricing jaisi fixed details
- kya kaam achha chala aur kyun
- galtiyan jo dobara nahi karni
- important decisions

Rules:
- Jo purani baat ab galat ya badal gayi hai, use update karo ya hata do.
- Koi bhi baat mat banao jo baatcheet ya purane brain mein nahi hai.
- Format: in headings ke neeche short bullet points:
## Founder ki pasand
## Clients aur projects
## Kya achha chala
## Galtiyan aur sudhaar
## Zaroori facts
- Zyada se zyada 40 bullets, Hinglish mein. Khali heading chhod do.
- Sirf brain likho, aur kuch nahi.`;

export async function learnBot(id: string) {
  const s = store();
  const doc: any = (await s.get("brain-" + id, { type: "json" })) || { brain: "", lastLearned: 0, log: [] };
  const since = doc.lastLearned || 0;
  const own: any[] = ((await s.get("chat-" + id, { type: "json" })) as any)?.msgs || [];
  const team: any[] = id === "team" ? [] : ((await s.get("chat-team", { type: "json" })) as any)?.msgs || [];
  const newOwn = own.filter((m) => (m.ts || 0) > since && !m.err);
  const newTeam = team.filter((m) => (m.ts || 0) > since && !m.err);
  const teamRel = newTeam.some((m) => m.who === id) ? newTeam : [];
  const all = [...newOwn.map((m) => ({ ...m, src: "Direct chat" })), ...teamRel.map((m) => ({ ...m, src: "Team group" }))]
    .sort((a, b) => (a.ts || 0) - (b.ts || 0));
  if (!all.length) return { id, skipped: true };

  const convo = all
    .map((m) => `[${m.src}] ${m.role === "user" ? "FOUNDER" : m.who === id ? "TUM" : String(m.who || "bot").toUpperCase()}: ${String(m.text).slice(0, 1500)}`)
    .join("\n\n")
    .slice(-14000);

  const res = await llm({
    messages: [
      { role: "system", content: BRAIN_SYS },
      { role: "user", content: `Bot id: ${id}\n\nPURANA BRAIN:\n${doc.brain || "(abhi khali hai)"}\n\nNAYI BAATCHEET:\n${convo}\n\nAb updated brain do.` },
    ],
    max: 1500,
  });
  if (!res.ok) throw new Error("AI error " + res.status);
  const j: any = await res.json();
  const brain = String(j.choices?.[0]?.message?.content || "").trim().slice(0, 6000);
  if (!brain) return { id, skipped: true };
  const maxTs = Math.max(...all.map((m) => m.ts || 0));
  const at = new Date().toISOString();
  await s.setJSON("brain-" + id, {
    brain,
    lastLearned: maxTs,
    updated: at,
    log: [{ at, msgs: all.length }, ...(doc.log || [])].slice(0, 30),
  });
  return { id, learned: all.length };
}
