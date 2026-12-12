import { getStore } from "@netlify/blobs";

export const store = () => getStore({ name: "pixelence-team-v2", consistency: "strong" });

export const env = (k: string): string | undefined => {
  try { return (globalThis as any).Netlify?.env?.get(k) ?? process.env[k]; } catch { return process.env[k]; }
};

// Password removed on request: the app is open to anyone with the link.
export const authed = (_req: Request) => true;

export const okId = (s: unknown): s is string => typeof s === "string" && /^[a-z0-9]{1,24}$/.test(s);

export const DEFAULT_BOTS = ["manager","sales","client","pm","strategy","social","copy","design","video","ads","seo","web","influencer","email","report","finance","hr","leads"];

export const deny = () => Response.json({ error: "Password galat hai" }, { status: 401 });
