import "server-only";
import { cache } from "react";
import { readItems, readSingleton } from "@directus/sdk";
import { directus } from "@/lib/directus";
import { applySponsors, getSponsorships } from "@/lib/sponsors";
import { getOwnerContent, overlay, ownerKey } from "@/lib/owner-content";

export type EventStatus = "published" | "archived" | "hidden";

/** A sponsored (format 1, with an optional reader offer: format 7) or community (format 12) slot. */
export interface Sponsor {
  kind: "featured" | "community";
  offer?: string;
  code?: string;
  until?: string;
}

/** An event as the site and its browser scripts use it (same shape as the old data/events.json). */
export interface SiteEvent {
  id: string;
  slug: string;
  status: EventStatus;
  title: string;
  start: string;
  end: string;
  time: string;
  endTime?: string;
  venue: string;
  area: string;
  address: string;
  online: boolean;
  category: string;
  summary: string;
  url: string;
  image: string;
  source: string;
  lat: number | null;
  lng: number | null;
  recurring?: boolean;
  schedule?: string;
  duration?: string;
  price?: string;
  language?: string;
  updated?: string | null;
  archivedAt?: string | null;
  sponsor?: Sponsor;
  /** True when an approved owner edit is laid over the scraped record. */
  owned?: boolean;
}

export interface Restaurant {
  id: string;
  name: string;
  address: string;
  area: string;
  borough: string;
  postcode: string;
  lat: number | null;
  lng: number | null;
  website: string | null;
  website_type: string | null;
  google_maps_url: string | null;
  google_maps_url_type: string | null;
  style: string | null;
  group: string | null;
  established: number | null;
  google_rating: number | null;
  google_reviews: number | null;
  price: string | null;
  accolades: string[];
  phone: string | null;
  note: string | null;
  sources: string[];
  last_verified: string | null;
}

export interface Page {
  slug: string;
  title: string;
  description: string | null;
  body: string;
  date_updated: string | null;
}

export interface Settings {
  feed_updated: string | null;
  feed_count: number | null;
  restaurants_updated: string | null;
  restaurants_criteria: string | null;
}

/** Today's date in London as YYYY-MM-DD. */
export function todayLondon(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Only web links may reach href/src, whatever ends up in Directus. */
export function safeUrl(u: unknown, httpsOnly = false): string {
  try {
    const x = new URL(String(u ?? ""));
    return x.protocol === "https:" || (!httpsOnly && x.protocol === "http:") ? x.href : "";
  } catch {
    return "";
  }
}

const EVENT_FIELDS = [
  "id", "slug", "status", "title", "start", "end", "time", "end_time", "venue", "area", "address", "online", "category",
  "summary", "url", "image", "source", "lat", "lng", "recurring", "schedule", "duration", "price", "language",
  "date_updated", "archived_at",
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toEvent(r: any): SiteEvent {
  const ev: SiteEvent = {
    id: r.id,
    slug: r.slug,
    status: r.status,
    title: r.title ?? "",
    start: r.start,
    end: r.end || r.start,
    time: r.time || "",
    venue: r.venue || "",
    area: r.area || "",
    address: r.address || "",
    online: Boolean(r.online),
    category: r.category || "Culture",
    summary: r.summary || "",
    url: safeUrl(r.url),
    image: safeUrl(r.image, true),
    source: r.source || "",
    lat: r.lat ?? null,
    lng: r.lng ?? null,
    updated: r.date_updated ?? null,
    archivedAt: r.archived_at ?? null,
  };
  if (r.end_time) ev.endTime = r.end_time;
  if (r.recurring) ev.recurring = true;
  for (const k of ["schedule", "duration", "price", "language"] as const) if (r[k]) ev[k] = r[k];
  return ev;
}

/** Owner edits (approved at /admin/queue) win over the scraped fields. */
async function owned(events: SiteEvent[]): Promise<SiteEvent[]> {
  const content = await getOwnerContent();
  if (!content.size) return events;
  return events.map((e) => {
    const v = content.get(ownerKey("event", e.id));
    if (!v) return e;
    const o = overlay(e, v);
    return { ...o, url: safeUrl(o.url), image: safeUrl(o.image, true), owned: true };
  });
}

const sortEvents = (a: SiteEvent, b: SiteEvent) =>
  a.start.localeCompare(b.start) || (a.time || "99:99").localeCompare(b.time || "99:99") || a.title.localeCompare(b.title);

/** Listed events: published and not over yet. The daily job archives finished ones; this also hides
 *  events that ended since its last run. */
export const getUpcomingEvents = cache(async (): Promise<SiteEvent[]> => {
  const today = todayLondon();
  const rows = await directus.request(
    readItems("teu_events", {
      fields: EVENT_FIELDS,
      filter: { status: { _eq: "published" }, end: { _gte: today } },
      sort: ["start", "time", "title"],
      limit: -1,
    }),
  );
  return applySponsors((await owned(rows.map(toEvent))).sort(sortEvents), await getSponsorships(today));
});

/** One event page: published or archived (archived pages stay up, marked as ended). */
export const getEventBySlug = cache(async (slug: string): Promise<SiteEvent | null> => {
  const rows = await directus.request(
    readItems("teu_events", {
      fields: EVENT_FIELDS,
      filter: { slug: { _eq: slug }, status: { _in: ["published", "archived"] } },
      limit: 1,
    }),
  );
  if (!rows[0]) return null;
  const ev = (await owned([toEvent(rows[0])]))[0]!;
  const today = todayLondon();
  if (ev.status === "published" && ev.end >= today) {
    const s = (await getSponsorships(today)).get(ev.id);
    // Same one-per-day rule as the lists: only show it if the lists show it.
    if (s && (await getUpcomingEvents()).find((e) => e.id === ev.id)?.sponsor) ev.sponsor = s;
  }
  return ev;
});

/** Events that have ended (archived, or past their end date), newest first. Their pages stay up;
 *  the archive and category pages link to them so they aren't orphaned. */
export const getPastEvents = cache(async (): Promise<SiteEvent[]> => {
  const today = todayLondon();
  const rows = await directus.request(
    readItems("teu_events", {
      fields: EVENT_FIELDS,
      filter: {
        _or: [{ status: { _eq: "archived" } }, { _and: [{ status: { _eq: "published" } }, { end: { _lt: today } }] }],
      },
      sort: ["-start", "title"],
      limit: -1,
    }),
  );
  return owned(rows.map(toEvent));
});

export const getEventById = cache(async (id: string): Promise<SiteEvent | null> => {
  const rows = await directus.request(
    readItems("teu_events", { fields: EVENT_FIELDS, filter: { id: { _eq: id }, status: { _in: ["published", "archived"] } }, limit: 1 }),
  );
  return rows[0] ? (await owned([toEvent(rows[0])]))[0]! : null;
});

/** Every event page that exists (listed and archived), for the sitemap. Never shrinks. */
export const getSitemapEvents = cache(async () => {
  const rows = await directus.request(
    readItems("teu_events", {
      fields: ["slug", "status", "start", "end", "date_updated"],
      filter: { status: { _in: ["published", "archived"] } },
      sort: ["-start"],
      limit: -1,
    }),
  );
  return rows as { slug: string; status: EventStatus; start: string; end: string; date_updated: string | null }[];
});

export const getRestaurants = cache(async (): Promise<Restaurant[]> => {
  const rows = await directus.request(
    readItems("teu_restaurants", { filter: { status: { _eq: "published" } }, sort: ["name"], limit: -1 }),
  );
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const list: Restaurant[] = rows.map((r: any) => ({
    id: r.id,
    name: r.name,
    address: r.address ?? "",
    area: r.area ?? "",
    borough: r.borough ?? "",
    postcode: r.postcode ?? "",
    lat: r.lat ?? null,
    lng: r.lng ?? null,
    website: safeUrl(r.website) || null,
    website_type: r.website_type ?? null,
    google_maps_url: safeUrl(r.google_maps_url) || null,
    google_maps_url_type: r.google_maps_url_type ?? null,
    style: r.style ?? null,
    group: r.restaurant_group ?? null,
    established: r.established ?? null,
    google_rating: r.google_rating ?? null,
    google_reviews: r.google_reviews ?? null,
    price: r.price ?? null,
    accolades: Array.isArray(r.accolades) ? r.accolades : [],
    phone: r.phone ?? null,
    note: r.note ?? null,
    sources: Array.isArray(r.sources) ? r.sources : [],
    last_verified: r.last_verified ?? null,
  }));
  const content = await getOwnerContent();
  if (!content.size) return list;
  return list.map((r) => {
    const v = content.get(ownerKey("restaurant", r.id));
    if (!v) return r;
    const o = overlay(r, v, true);
    return { ...o, website: safeUrl(o.website ?? "") || null };
  });
});

export const getPage = cache(async (slug: string): Promise<Page | null> => {
  const rows = await directus.request(
    readItems("teu_pages", { filter: { slug: { _eq: slug }, status: { _eq: "published" } }, limit: 1 }),
  );
  return (rows[0] as Page) ?? null;
});

export const getSettings = cache(async (): Promise<Settings> => {
  return (await directus.request(readSingleton("teu_settings"))) as Settings;
});

/** The feed in the old data/events.json shape, for the browser scripts and /data/events.json. */
export async function getFeed() {
  const [events, settings] = await Promise.all([getUpcomingEvents(), getSettings()]);
  return {
    updated: settings.feed_updated ?? null,
    count: events.length,
    events: events.map(publicEvent),
  };
}

/** What the browser needs per event (drops bookkeeping fields). */
export function publicEvent(e: SiteEvent) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { status, updated, archivedAt, ...rest } = e;
  return rest;
}

// ---------- geography ----------
export function metres(aLat: number, aLng: number, bLat: number, bLng: number) {
  const R = 6371000;
  const rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad;
  const dLng = (bLng - aLng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Up to 6 restaurants within 3 km, or the 3 closest with a note when none is that close. */
export function nearbyRestaurants(ev: SiteEvent, restaurants: Restaurant[]) {
  if (ev.online || ev.lat == null || ev.lng == null) return { list: [], note: "" };
  const ranked = restaurants
    .filter((r) => r.lat != null && r.lng != null)
    .map((r) => ({ ...r, m: metres(ev.lat!, ev.lng!, r.lat!, r.lng!) }))
    .sort((a, b) => a.m - b.m);
  const close = ranked.filter((r) => r.m <= 3000).slice(0, 6);
  if (close.length) return { list: close, note: "" };
  return {
    list: ranked.slice(0, 3),
    note: "None of our picks are within walking distance of this venue, so here are the closest ones.",
  };
}
