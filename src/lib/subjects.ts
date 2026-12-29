import "server-only";
import { getEventById, type SiteEvent } from "@/lib/data";
import { getRestaurantById, restaurantHref } from "@/lib/places";

import { EDITABLE, type SubjectKind } from "@/lib/ownership";

const eventHref = (e: Pick<SiteEvent, "slug">) => `/events/${e.slug}`;

export interface Subject { kind: SubjectKind; id: string; name: string; path: string; values: Record<string, string>; ended: boolean }

/** A claimable listing with its current (public) values for the editable fields. */
export async function getSubject(kind: SubjectKind, id: string): Promise<Subject | null> {
  if (kind === "restaurant") {
    const r = await getRestaurantById(id);
    if (!r) return null;
    const values: Record<string, string> = {};
    for (const f of EDITABLE.restaurant) values[f.key] = String((r as unknown as Record<string, unknown>)[f.key] ?? "");
    return { kind, id, name: r.name, path: restaurantHref(r), values, ended: false };
  }
  const e: SiteEvent | null = await getEventById(id);
  if (!e) return null;
  const values: Record<string, string> = {};
  for (const f of EDITABLE.event) values[f.key] = String((e as unknown as Record<string, unknown>)[f.key] ?? "");
  const today = new Date().toISOString().slice(0, 10);
  return { kind, id, name: e.title, path: eventHref(e), values, ended: e.status === "archived" || (e.end || e.start) < today };
}
