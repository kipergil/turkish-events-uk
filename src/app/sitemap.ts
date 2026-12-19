import type { MetadataRoute } from "next";
import { getSitemapEvents, getSettings, todayLondon } from "@/lib/data";
import { abs } from "@/lib/site";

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
  return [...fixed, ...eventPages];
}
