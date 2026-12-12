import { store } from "./common.mts";

const UA = "PixelenceCrew/1.0 (lead finder; contact: utkarsh.trakoraaiindia@gmail.com)";
const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"];

export type Lead = {
  id: string; name: string; category: string; phone: string; email: string; website: string;
  instagram: string; address: string; lat: number; lon: number; maps: string; whatsapp: string;
};

const clean = (v: unknown, n = 200) => String(v ?? "").trim().slice(0, n);
const okTag = (s: string) => /^[a-z_:]{2,40}$/.test(s);
const okVal = (s: string) => /^[A-Za-z0-9_ ;-]{1,60}$/.test(s);

export async function geocode(location: string) {
  const u = "https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=" + encodeURIComponent(location);
  const r = await fetch(u, { headers: { "user-agent": UA, "accept-language": "en" } });
  if (!r.ok) throw new Error("Location dhoondhne mein dikkat aayi (" + r.status + ")");
  const j: any[] = await r.json();
  if (!j.length) throw new Error(`"${location}" location nahi mili. Thoda alag likh kar try karo (jaise "Laxmi Nagar, Delhi").`);
  return j[0];
}

function areaFilter(g: any) {
  const id = Number(g.osm_id);
  if (g.osm_type === "relation") return { pre: `area(id:${3600000000 + id})->.a;`, f: "(area.a)" };
  if (g.osm_type === "way" && (g.class === "boundary" || g.class === "place")) return { pre: `area(id:${2400000000 + id})->.a;`, f: "(area.a)" };
  return { pre: "", f: `(around:4000,${Number(g.lat)},${Number(g.lon)})` };
}

const phoneOf = (t: any) => clean(t.phone || t["contact:phone"] || t["contact:mobile"] || t.mobile, 60);
function waLink(phone: string) {
  let d = phone.split(/[;,/]/)[0].replace(/\D/g, "");
  if (d.startsWith("0")) d = d.replace(/^0+/, "");
  if (d.length === 10) d = "91" + d;
  return d.length >= 11 && d.length <= 13 ? "https://wa.me/" + d : "";
}

export async function searchLeads(opts: { location: string; tags: [string, string][]; limit: number; category: string }) {
  const tags = (opts.tags || []).filter((t) => Array.isArray(t) && okTag(String(t[0])) && okVal(String(t[1]))).slice(0, 6);
  if (!tags.length) throw new Error("Is category ke liye search tag samajh nahi aaya. Category thoda alag likho (jaise gym, cafe, salon, clinic).");
  const g = await geocode(opts.location);
  const { pre, f } = areaFilter(g);
  const body = tags.map(([k, v]) => `nwr["${k}"="${v}"]${f};`).join("\n");
  const q = `[out:json][timeout:10];${pre}(\n${body}\n);out center 600;`;
  let j: any = null, lastErr = "";
  const t0 = Date.now();
  for (const url of OVERPASS) {
    if (Date.now() - t0 > 22000) break;
    try {
      const r = await fetch(url, { method: "POST", headers: { "user-agent": UA, "content-type": "application/x-www-form-urlencoded", accept: "application/json" }, body: "data=" + encodeURIComponent(q), signal: AbortSignal.timeout(11000) });
      const txt = await r.text();
      if (r.ok && txt.trim().startsWith("{")) { j = JSON.parse(txt); break; }
      // Overpass sends an HTML/XML page on errors: pull out the readable message
      const msg = (txt.match(/<strong[^>]*>Error<\/strong>:?([\s\S]*?)<\/p>/i)?.[1] || txt.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim().slice(0, 160);
      lastErr = `status ${r.status}: ${msg}`;
      console.log("overpass", url, lastErr);
    } catch (e: any) { lastErr = e.message; }
  }
  if (!j) {
    // Overpass busy: fall back to the Nominatim search server (also OpenStreetMap data)
    const leads = await nominatimLeads(opts.category, opts.location, tags, g, opts.limit);
    if (leads.length) return { area: clean(g.display_name, 160), total: leads.length, leads, source: "nominatim" };
    throw new Error("Map servers abhi busy hain aur backup search mein bhi kuch nahi mila. 2-3 minute baad try karo. (Detail: " + lastErr + ")");
  }
  const seen = new Set<string>();
  const leads: Lead[] = [];
  for (const el of j.elements || []) {
    const t = el.tags || {};
    const name = clean(t.name || t["name:en"], 120);
    if (!name) continue;
    const id = el.type[0] + el.id;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
    const address = [t["addr:housenumber"], t["addr:street"], t["addr:suburb"] || t["addr:neighbourhood"], t["addr:city"], t["addr:postcode"]].filter(Boolean).join(", ");
    const phone = phoneOf(t);
    leads.push({
      id, name, category: opts.category, phone,
      email: clean(t.email || t["contact:email"], 120),
      website: clean(t.website || t["contact:website"], 200),
      instagram: clean(t["contact:instagram"], 200),
      address: clean(address, 200),
      lat, lon,
      maps: lat ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}%20${lat},${lon}` : "",
      whatsapp: phone ? waLink(phone) : "",
    });
  }
  // contact details first
  leads.sort((a, b) => Number(!!b.phone || !!b.email) - Number(!!a.phone || !!a.email));
  return { area: clean(g.display_name, 160), total: leads.length, leads };
}

function toLead(id: string, name: string, t: any, addr: string, lat: number, lon: number, category: string): Lead {
  const phone = phoneOf(t);
  return {
    id, name, category, phone,
    email: clean(t.email || t["contact:email"], 120),
    website: clean(t.website || t["contact:website"], 200),
    instagram: clean(t["contact:instagram"], 200),
    address: clean(addr, 200), lat, lon,
    maps: lat ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}%20${lat},${lon}` : "",
    whatsapp: phone ? waLink(phone) : "",
  };
}

async function nominatimLeads(category: string, location: string, tags: [string, string][], g: any, limit: number): Promise<Lead[]> {
  const words = new Set<string>([category, ...tags.map((t) => String(t[1]).replace(/_/g, " "))].map((w) => w.trim()).filter(Boolean));
  const out: Lead[] = [];
  const seen = new Set<string>();
  const bb = (g.boundingbox || []).map(Number); // [south, north, west, east]
  let viewbox = "";
  if (bb.length === 4) {
    const pad = 0.03;
    viewbox = `&viewbox=${bb[2] - pad},${bb[1] + pad},${bb[3] + pad},${bb[0] - pad}`;
  }
  for (const w of [...words].slice(0, 4)) {
    if (out.length >= limit) break;
    const u = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=40&countrycodes=in&addressdetails=1&extratags=1${viewbox}&q=${encodeURIComponent(w + " in " + location)}`;
    try {
      const r = await fetch(u, { headers: { "user-agent": UA, "accept-language": "en" }, signal: AbortSignal.timeout(9000) });
      if (!r.ok) continue;
      const arr: any[] = await r.json();
      for (const it of arr) {
        const name = clean(it.name || String(it.display_name || "").split(",")[0], 120);
        if (!name || seen.has(name.toLowerCase())) continue;
        seen.add(name.toLowerCase());
        const a = it.address || {};
        const addr = [a.house_number, a.road, a.suburb || a.neighbourhood, a.city || a.town || a.state_district, a.postcode].filter(Boolean).join(", ");
        out.push(toLead((it.osm_type || "x")[0] + it.osm_id, name, it.extratags || {}, addr, Number(it.lat), Number(it.lon), category));
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 1100)); // Nominatim allows ~1 request per second
  }
  out.sort((a, b) => Number(!!b.phone || !!b.email) - Number(!!a.phone || !!a.email));
  return out;
}

export async function markSeen(ids: string[]) {
  const s = store();
  const cur: any = (await s.get("leads-seen", { type: "json" })) || { ids: [] };
  const set = new Set<string>(cur.ids);
  ids.forEach((i) => set.add(i));
  await s.setJSON("leads-seen", { ids: [...set].slice(-20000) });
  return set;
}
export async function getSeen() {
  const cur: any = (await store().get("leads-seen", { type: "json" })) || { ids: [] };
  return new Set<string>(cur.ids);
}

export function leadsMarkdown(leads: Lead[], start = 1) {
  return leads.map((l, i) => {
    const links = [
      l.whatsapp && `[WhatsApp](${l.whatsapp})`,
      l.website && /^https?:\/\//.test(l.website) && `[Website](${l.website.replace(/^http:/, "https:")})`,
      l.maps && `[Map](${l.maps})`,
    ].filter(Boolean).join(" · ");
    const lines = [`**${start + i}. ${l.name}**`];
    if (l.address) lines.push("Address: " + l.address);
    if (l.phone) lines.push("Phone: " + l.phone);
    if (l.email) lines.push("Email: " + l.email);
    if (links) lines.push(links);
    return lines.join("\n");
  }).join("\n\n");
}
