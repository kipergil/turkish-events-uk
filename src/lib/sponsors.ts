import "server-only";
import { cache } from "react";
import { readItems } from "@directus/sdk";
import { directus } from "@/lib/directus";
import type { SiteEvent, Sponsor } from "@/lib/data";

/** At most this many community picks are shown at once (format 12). */
export const MAX_COMMUNITY = 2;

interface Row {
  id: number;
  format: "featured" | "community";
  event_id: string;
  starts_on: string | null;
  ends_on: string | null;
  offer: string | null;
  promo_code: string | null;
  offer_until: string | null;
}

/** Active slots running today, keyed by event id. Fails open: no slots if Directus refuses. */
export const getSponsorships = cache(async (today: string): Promise<Map<string, Sponsor>> => {
  let rows: Row[] = [];
  // Local testing only: TEU_SPONSOR_FIXTURE=/path/rows.json shows slots without touching Directus.
  if (process.env.TEU_SPONSOR_FIXTURE && process.env.VERCEL !== "1") {
    const { readFileSync } = await import("node:fs");
    rows = JSON.parse(readFileSync(process.env.TEU_SPONSOR_FIXTURE, "utf8")) as Row[];
  } else try {
    rows = (await directus.request(
      readItems("teu_sponsorships", {
        fields: ["id", "format", "event_id", "starts_on", "ends_on", "offer", "promo_code", "offer_until"],
        filter: { status: { _eq: "active" } },
        sort: ["starts_on", "id"],
        limit: -1,
      }),
    )) as Row[];
  } catch {
    return new Map();
  }
  const out = new Map<string, Sponsor>();
  let community = 0;
  for (const r of rows) {
    if ((r.starts_on && r.starts_on > today) || (r.ends_on && r.ends_on < today) || out.has(r.event_id)) continue;
    if (r.format === "community") {
      if (community >= MAX_COMMUNITY) continue;
      community++;
      out.set(r.event_id, { kind: "community" });
      continue;
    }
    const s: Sponsor = { kind: "featured" };
    const offerLive = !r.offer_until || r.offer_until >= today;
    if (offerLive && (r.offer || r.promo_code)) {
      if (r.offer) s.offer = r.offer;
      if (r.promo_code) s.code = r.promo_code;
      if (r.offer_until) s.until = r.offer_until;
    }
    out.set(r.event_id, s);
  }
  return out;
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
