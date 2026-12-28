import "server-only";
import { cache } from "react";
import { readItems } from "@directus/sdk";
import { directus } from "@/lib/directus";
import type { Restaurant, SiteEvent, Sponsor } from "@/lib/data";

/** At most this many community picks are shown at once (format 12). */
export const MAX_COMMUNITY = 2;

type Format = "featured" | "community" | "dontmiss" | "restaurant" | "pin";
interface Row {
  id: number;
  format: Format;
  event_id: string | null;
  restaurant_id: string | null;
  starts_on: string | null;
  ends_on: string | null;
  offer: string | null;
  promo_code: string | null;
  offer_until: string | null;
  pin_name: string | null;
  pin_kind: string | null;
  pin_lat: number | null;
  pin_lng: number | null;
  pin_address: string | null;
  pin_url: string | null;
}

const FIELDS = ["id", "format", "event_id", "restaurant_id", "starts_on", "ends_on", "offer", "promo_code", "offer_until",
  "pin_name", "pin_kind", "pin_lat", "pin_lng", "pin_address", "pin_url"];

/** Active slots whose date window includes today, in booking order. Fails open: none if Directus refuses. */
const getRows = cache(async (today: string): Promise<Row[]> => {
  let rows: Row[] = [];
  // Local testing only: TEU_SPONSOR_FIXTURE=/path/rows.json shows slots without touching Directus.
  if (process.env.TEU_SPONSOR_FIXTURE && process.env.VERCEL !== "1") {
    const { readFileSync } = await import("node:fs");
    rows = JSON.parse(readFileSync(process.env.TEU_SPONSOR_FIXTURE, "utf8")) as Row[];
  } else try {
    rows = (await directus.request(
      readItems("teu_sponsorships", { fields: FIELDS, filter: { status: { _eq: "active" } }, sort: ["starts_on", "id"], limit: -1 }),
    )) as Row[];
  } catch {
    return [];
  }
  return rows.filter((r) => !(r.starts_on && r.starts_on > today) && !(r.ends_on && r.ends_on < today));
});

/** The reader offer of a slot, if it hasn't run out. */
function offerOf(r: Row, today: string): Pick<Sponsor, "offer" | "code" | "until"> {
  if ((r.offer_until && r.offer_until < today) || !(r.offer || r.promo_code)) return {};
  return { ...(r.offer ? { offer: r.offer } : {}), ...(r.promo_code ? { code: r.promo_code } : {}), ...(r.offer_until ? { until: r.offer_until } : {}) };
}

/** Featured (format 1, with optional offer: format 7) and community (format 12) slots, keyed by event id. */
export const getSponsorships = cache(async (today: string): Promise<Map<string, Sponsor>> => {
  const out = new Map<string, Sponsor>();
  let community = 0;
  for (const r of await getRows(today)) {
    if (!r.event_id || out.has(r.event_id)) continue;
    if (r.format === "community") {
      if (community >= MAX_COMMUNITY) continue;
      community++;
      out.set(r.event_id, { kind: "community" });
    } else if (r.format === "featured") out.set(r.event_id, { kind: "featured", ...offerOf(r, today) });
  }
  return out;
});

/** Format 2: event ids booked for the home page's "Don't miss" strip, in booking order. */
export const getDontMiss = cache(async (today: string): Promise<string[]> =>
  (await getRows(today)).filter((r) => r.format === "dontmiss" && r.event_id).map((r) => r.event_id!));

export interface RestaurantSlot { offer?: string; code?: string; until?: string }
/** Format 5: restaurants paired with nearby events, keyed by restaurant id. */
export const getRestaurantSlots = cache(async (today: string): Promise<Map<string, RestaurantSlot>> => {
  const out = new Map<string, RestaurantSlot>();
  for (const r of await getRows(today)) if (r.format === "restaurant" && r.restaurant_id && !out.has(r.restaurant_id)) out.set(r.restaurant_id, offerOf(r, today));
  return out;
});

/** Format 5 radius: the restaurant shows on events within this walk. */
export const PAIR_RADIUS_M = 1500;

export interface Pin { id: string; name: string; kind: string; lat: number; lng: number; address: string; url: string; offer: string; code: string; href: string }
const httpsOnly = (u: string | null) => { try { return u && new URL(u).protocol === "https:" ? u : ""; } catch { return ""; } };
/** Format 6: gold pins, at most MAX_PINS_PER_REGION per part of London. */
export const MAX_PINS_PER_REGION = 2;
export const getPins = cache(async (today: string, restaurants: Restaurant[], regionOf: (p: { lat: number; lng: number; online: boolean }) => { slug: string } | null): Promise<Pin[]> => {
  const byId = new Map(restaurants.map((r) => [r.id, r]));
  const perRegion = new Map<string, number>();
  const out: Pin[] = [];
  for (const r of await getRows(today)) {
    if (r.format !== "pin") continue;
    const rest = r.restaurant_id ? byId.get(r.restaurant_id) : undefined;
    const lat = rest?.lat ?? r.pin_lat, lng = rest?.lng ?? r.pin_lng;
    const name = r.pin_name || rest?.name;
    if (lat == null || lng == null || !name) continue;
    const region = regionOf({ lat, lng, online: false })?.slug ?? "other";
    if ((perRegion.get(region) ?? 0) >= MAX_PINS_PER_REGION) continue;
    perRegion.set(region, (perRegion.get(region) ?? 0) + 1);
    const o = offerOf(r, today);
    out.push({
      id: `pin-${r.id}`, name, lat, lng,
      kind: r.pin_kind || (rest ? rest.style || "Turkish restaurant" : ""),
      address: r.pin_address || rest?.address || "",
      url: httpsOnly(r.pin_url) || (rest?.website ? httpsOnly(rest.website) : ""),
      offer: o.offer ?? "", code: o.code ?? "",
      href: rest ? `/restaurants/${rest.id}` : "",
    });
  }
  return out;
});

export interface EventExtras {
  paid: boolean;
  intro: string;
  video: { provider: "youtube" | "vimeo"; id: string } | null;
  lineup: string[];
  faq: { q: string; a: string }[];
  gallery: string[];
  ageLimit: string;
  accessibility: string;
}
function parseVideo(u: string | null): EventExtras["video"] {
  if (!u) return null;
  try {
    const x = new URL(u);
    const host = x.hostname.replace(/^www\.|^m\./, "");
    let id = "";
    if (host === "youtu.be") id = x.pathname.slice(1);
    else if (host === "youtube.com" || host === "youtube-nocookie.com") id = x.searchParams.get("v") || x.pathname.match(/\/(?:embed|shorts|live)\/([^/?]+)/)?.[1] || "";
    if (id && /^[\w-]{6,20}$/.test(id)) return { provider: "youtube", id };
    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const v = x.pathname.match(/(\d{5,})/)?.[1];
      if (v) return { provider: "vimeo", id: v };
    }
  } catch { /* not a link */ }
  return null;
}
/** Format 4: organiser extras for one event, or null. */
export const getEventExtras = cache(async (eventId: string): Promise<EventExtras | null> => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let r: any = null;
  if (process.env.TEU_EXTRAS_FIXTURE && process.env.VERCEL !== "1") {
    const { readFileSync } = await import("node:fs");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    r = (JSON.parse(readFileSync(process.env.TEU_EXTRAS_FIXTURE, "utf8")) as any[]).find((x) => x.event_id === eventId) ?? null;
  } else try {
    const rows = await directus.request(readItems("teu_event_extras", { filter: { event_id: { _eq: eventId }, status: { _eq: "active" } }, limit: 1 }));
    r = rows[0] ?? null;
  } catch {
    return null;
  }
  if (!r) return null;
  const faq = (Array.isArray(r.faq) ? r.faq : []).filter((f: { q?: string; a?: string }) => f && f.q && f.a).slice(0, 12);
  return {
    paid: Boolean(r.paid),
    intro: (r.intro || "").trim(),
    video: parseVideo(r.video_url),
    lineup: String(r.lineup || "").split("\n").map((l: string) => l.trim()).filter(Boolean).slice(0, 30),
    faq,
    gallery: (Array.isArray(r.gallery) ? r.gallery : []).map((u: string) => httpsOnly(u)).filter(Boolean).slice(0, 6),
    ageLimit: r.age_limit || "",
    accessibility: r.accessibility || "",
  };
});

/**
 * Attach slots to events. Only one highlighted event per day (featured wins over community, then the
 * earliest slot), so a day's list never fills up with sponsored rows. Highlighted events sort first
 * within their own day; other days are untouched.
 */
export function applySponsors(events: SiteEvent[], slots: Map<string, Sponsor>): SiteEvent[] {
  if (!slots.size) return events;
  const byId = new Map(events.map((e) => [e.id, e]));
  const winners = new Map<string, { id: string; s: Sponsor }>(); // start day -> slot
  // Slots in booking order (the Map keeps getSponsorships' sort), so the earlier booking wins a tie.
  for (const [id, s] of slots) {
    const e = byId.get(id);
    if (!e) continue;
    const held = winners.get(e.start);
    if (!held || (held.s.kind === "community" && s.kind === "featured")) winners.set(e.start, { id, s });
  }
  const chosen = new Map([...winners.values()].map((w) => [w.id, w.s]));
  const tagged = events.map((e) => (chosen.has(e.id) ? { ...e, sponsor: chosen.get(e.id)! } : e));
  const rank = (e: SiteEvent) => (e.sponsor ? 0 : 1);
  // Stable sort: only reorders within the same start day.
  return tagged.map((e, i) => ({ e, i })).sort((a, b) => a.e.start.localeCompare(b.e.start) || rank(a.e) - rank(b.e) || a.i - b.i).map((x) => x.e);
}
