import { getStore } from "@netlify/blobs";

export const store = () => getStore({ name: "pixelence-team", consistency: "strong" });

export const env = (k: string): string | undefined => {
  try { return (globalThis as any).Netlify?.env?.get(k) ?? process.env[k]; } catch { return process.env[k]; }
};

export const authed = (req: Request) => {
  const p = env("APP_PASSWORD");
  return !!p && req.headers.get("x-pass") === p;
};

export const okId = (s: unknown): s is string => typeof s === "string" && /^[a-z0-9]{1,24}$/.test(s);

export const DEFAULT_BOTS = ["manager","sales","client","pm","strategy","social","copy","design","video","ads","seo","web","influencer","email","report","finance","hr"];

export const deny = () => Response.json({ error: "Password galat hai" }, { status: 401 });
