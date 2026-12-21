/**
 * Pages for places: one per restaurant (from teu_restaurants) and one per event venue that has
 * hosted at least two listed events (worked out from the events themselves).
 */
import { cache } from "react";
import type { Restaurant, SiteEvent } from "@/lib/data";
import { getPastEvents, getRestaurants, getUpcomingEvents, metres } from "@/lib/data";

export const restaurantHref = (r: Pick<Restaurant, "id">) => `/restaurants/${r.id}`;

const slugify = (s: string) =>
  s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** Same venue whatever the spelling: "The O2", "the O2 " and "O2" share a key. */
const venueKey = (name: string) => slugify(name.replace(/^the\s+/i, ""));

export interface Venue {
  slug: string;
  name: string;
  address: string;
  area: string;
  lat: number | null;
  lng: number | null;
  upcoming: SiteEvent[];
  past: SiteEvent[];
  /** Keys of every spelling seen, so an event under any of them links here. */
  aliases: string[];
}

const MIN_EVENTS = 2;
/** Placeholders that aren't a place you can go to. */
const NOT_A_VENUE = /meeting point|\bTB[AC]\b|various|secret location|online|to be confirmed/i;

export const getVenues = cache(async (): Promise<Venue[]> => {
  const [upcoming, past] = await Promise.all([getUpcomingEvents(), getPastEvents()]);
  type Group = { names: Map<string, number>; up: SiteEvent[]; past: SiteEvent[] };
  const groups = new Map<string, Group>();
  const add = (e: SiteEvent, kind: "up" | "past") => {
    if (e.online || !e.venue.trim() || NOT_A_VENUE.test(e.venue)) return;
    const k = venueKey(e.venue);
    if (!k) return;
    const g: Group = groups.get(k) ?? { names: new Map<string, number>(), up: [], past: [] };
    g.names.set(e.venue.trim(), (g.names.get(e.venue.trim()) ?? 0) + 1);
    g[kind].push(e);
    groups.set(k, g);
  };
  upcoming.forEach((e) => add(e, "up"));
  past.forEach((e) => add(e, "past"));
  // A venue also listed by its street address ("172 Upper St" for Workers Cafe) shares its coordinates: merge them.
  const coords = (g: Group) => [...g.up, ...g.past].find((e) => e.lat != null && e.lng != null);
  const keys = [...groups.keys()];
  for (let i = 0; i < keys.length; i++) {
    const a = groups.get(keys[i]!);
    const pa = a && coords(a);
    if (!a || !pa) continue;
    for (let j = i + 1; j < keys.length; j++) {
      const b = groups.get(keys[j]!);
      const pb = b && coords(b);
      // Only when one of them is a street address: indigo at The O2 and The O2 Arena share a spot but aren't one venue.
      const addressy = (g: Group) => [...g.names.keys()].every((n) => /^\d/.test(n));
      if (!b || !pb || metres(pa.lat!, pa.lng!, pb.lat!, pb.lng!) > 40 || !(addressy(a) || addressy(b))) continue;
      for (const [n, c] of b.names) a.names.set(n, (a.names.get(n) ?? 0) + c);
      a.up.push(...b.up);
      a.past.push(...b.past);
      groups.delete(keys[j]!);
    }
  }
  const out: Venue[] = [];
  for (const g of groups.values()) {
    if (g.up.length + g.past.length < MIN_EVENTS) continue;
    // The most used name, preferring a real name over a street address ("172 Upper St").
    const name = [...g.names].sort((a, b) => Number(/^\d/.test(a[0])) - Number(/^\d/.test(b[0])) || b[1] - a[1])[0]![0];
    const ref = [...g.up, ...g.past].find((e) => e.lat != null && e.address) ?? g.up[0] ?? g.past[0]!;
    // The URL comes from the chosen name, so it stays put as other spellings come and go.
    const slug = venueKey(name);
    const aliases = [...new Set([...g.names.keys()].map(venueKey))];
    out.push({ slug, name, address: ref.address, area: ref.area, lat: ref.lat, lng: ref.lng, upcoming: g.up, past: g.past, aliases });
  }
  return out.sort((a, b) => b.upcoming.length - a.upcoming.length || b.past.length - a.past.length || a.name.localeCompare(b.name));
});

export async function venueHrefFor(e: SiteEvent): Promise<string | null> {
  if (e.online || !e.venue) return null;
  const k = venueKey(e.venue);
  const v = (await getVenues()).find((x) => x.aliases.includes(k));
  return v ? `/venues/${v.slug}` : null;
}

/** Restaurants within `radius` metres of a point, nearest first. */
export function restaurantsNear(lat: number | null, lng: number | null, list: Restaurant[], radius = 3000, max = 6) {
  if (lat == null || lng == null) return [];
  return list
    .filter((r) => r.lat != null && r.lng != null)
    .map((r) => ({ ...r, m: metres(lat, lng, r.lat!, r.lng!) }))
    .filter((r) => r.m > 1 && r.m <= radius)
    .sort((a, b) => a.m - b.m)
    .slice(0, max);
}

/** Upcoming events within `radius` metres, soonest first. */
export function eventsNear(lat: number | null, lng: number | null, events: SiteEvent[], radius = 2500, max = 6) {
  if (lat == null || lng == null) return [];
  return events.filter((e) => !e.online && e.lat != null && e.lng != null && metres(lat, lng, e.lat, e.lng) <= radius).slice(0, max);
}

export const getRestaurantById = async (id: string) => (await getRestaurants()).find((r) => r.id === id) ?? null;
export { slugify };
