import type { MetadataRoute } from "next";
import { getSitemapEvents, getSettings, todayLondon } from "@/lib/data";
import { abs } from "@/lib/site";
import { CATEGORIES, REGIONS, WHEN, getBrowseData, regionOf } from "@/lib/hubs";
import { getRestaurants } from "@/lib/data";
import { getVenues } from "@/lib/places";
import { TR_PATHS } from "@/lib/i18n";

export const revalidate = 900; // seconds

/**
 * Every page, including every event ever listed. Archived (ended) events stay in the sitemap for
 * good: their pages keep working, marked as ended, so the sitemap never points at a 404.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [events, settings] = await Promise.all([getSitemapEvents(), getSettings()]);
  const today = todayLondon();
  const feedUpdated = settings.feed_updated ? new Date(settings.feed_updated) : new Date();
  const fixed: MetadataRoute.Sitemap = [
    { url: abs("/"), lastModified: feedUpdated, changeFrequency: "daily", priority: 1 },
    { url: abs("/explore"), lastModified: feedUpdated, changeFrequency: "daily", priority: 0.7 },
    { url: abs("/restaurants"), lastModified: settings.restaurants_updated ? new Date(settings.restaurants_updated) : feedUpdated, changeFrequency: "weekly", priority: 0.7 },
    { url: abs("/advent"), changeFrequency: "yearly", priority: 0.4 },
    { url: abs("/about"), changeFrequency: "monthly", priority: 0.3 },
    { url: abs("/advertise"), changeFrequency: "monthly", priority: 0.3 },
  ];
  const eventPages: MetadataRoute.Sitemap = events.map((e) => {
    const upcoming = e.status === "published" && (e.end || e.start) >= today;
    return {
      url: abs(`/events/${e.slug}`),
      ...(e.date_updated ? { lastModified: new Date(e.date_updated) } : {}),
      changeFrequency: upcoming ? "daily" : "yearly",
      priority: upcoming ? 0.8 : 0.3,
    };
  });
  const { months, upcoming, past } = await getBrowseData();
  const all = [...upcoming, ...past];
  const hub = (path: string, priority: number, changeFrequency: "daily" | "monthly" = "daily") =>
    ({ url: abs(path), lastModified: feedUpdated, changeFrequency, priority });
  const hubs: MetadataRoute.Sitemap = [
    hub("/events", 0.8),
    ...WHEN.map((w) => hub(`/whats-on/${w.slug}`, 0.8)),
    // Only landing pages with something on them (empty ones are noindex).
    ...CATEGORIES.filter((c) => all.some((e) => e.category === c.name)).map((c) => hub(`/category/${c.slug}`, 0.7)),
    ...REGIONS.filter((r) => all.some((e) => regionOf(e)?.slug === r.slug)).map((r) => hub(`/london/${r.slug}`, 0.7)),
    hub("/archive", 0.4, "monthly"),
    ...months.map((m) => ({ url: abs(`/archive/${m}`), changeFrequency: "monthly" as const, priority: 0.3 })),
  ];
  const [restaurants, venues] = await Promise.all([getRestaurants(), getVenues()]);
  const restUpdated = settings.restaurants_updated ? new Date(settings.restaurants_updated) : feedUpdated;
  const places: MetadataRoute.Sitemap = [
    ...restaurants.map((r) => ({ url: abs(`/restaurants/${r.id}`), lastModified: restUpdated, changeFrequency: "monthly" as const, priority: 0.5 })),
    hub("/venues", 0.5),
    ...venues.map((v) => ({ url: abs(`/venues/${v.slug}`), lastModified: feedUpdated, changeFrequency: (v.upcoming.length ? "weekly" : "monthly") as "weekly" | "monthly", priority: v.upcoming.length ? 0.6 : 0.3 })),
  ];
  // Pages that exist in English and Turkish carry hreflang alternates; the Turkish copies are listed too.
  const alt = (path: string) => ({ languages: { "en-GB": abs(path), tr: abs(TR_PATHS[path]!), "x-default": abs(path) } });
  const pair = (list: MetadataRoute.Sitemap) =>
    list.flatMap((item) => {
      const path = item.url.slice(abs("/").length - 1) || "/";
      const tr = TR_PATHS[path];
      return tr ? [{ ...item, alternates: alt(path) }, { ...item, url: abs(tr), priority: Math.round(((item.priority ?? 0.5) - 0.1) * 10) / 10, alternates: alt(path) }] : [item];
    });
  return [...pair(fixed), ...pair(hubs), ...places, ...eventPages];
}
