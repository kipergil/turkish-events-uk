import type { Restaurant, SiteEvent } from "@/lib/data";
import { INSTAGRAM_URL, KOFI_URL, SITE_NAME, SITE_URL, abs } from "@/lib/site";

// ---------- dates ----------
const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!, 12));
};
const fmtLong = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const fmtShort = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
const fmtTitleDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const fmtDayMonth = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export const spanDays = (e: Pick<SiteEvent, "start" | "end">) =>
  Math.round((parse(e.end || e.start).getTime() - parse(e.start).getTime()) / 864e5);
export const longDate = (s: string) => fmtLong.format(parse(s));
export const shortDate = (s: string) => fmtShort.format(parse(s));
/** "23 Dec 2026", for page titles. */
export const titleDate = (s: string) => fmtTitleDate.format(parse(s));
export const dayMonth = (s: string) => fmtDayMonth.format(parse(s));

/** "Saturday 20 December 2026, 19:30", "6 December to 9 May 2027" or the recurring schedule. */
export function whenText(ev: SiteEvent): string {
  if (ev.recurring) return ev.schedule || "Bookable any day";
  if (spanDays(ev) >= 2) return `${shortDate(ev.start)} to ${longDate(ev.end)}`;
  return `${longDate(ev.start)}${ev.time ? `, ${ev.time}` : ""}`;
}

export function placeText(ev: SiteEvent): string {
  if (ev.online) return "Online event";
  return [ev.venue, ev.address, ev.area].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(", ");
}

/** UTC offset of London on a given day: "+00:00" (GMT) or "+01:00" (BST). */
export function londonOffset(day: string, time = "12:00"): string {
  const [h, m] = time.split(":").map(Number);
  const probe = new Date(`${day}T${String(h ?? 12).padStart(2, "0")}:${String(m ?? 0).padStart(2, "0")}:00Z`);
  const name = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", timeZoneName: "longOffset" })
    .formatToParts(probe)
    .find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const mm = name.match(/GMT([+-]\d{2}):?(\d{2})?/);
  return mm ? `${mm[1]}:${mm[2] ?? "00"}` : "+00:00";
}

const iso = (day: string, time?: string) => (time && /^\d{1,2}:\d{2}$/.test(time) ? `${day}T${time.padStart(5, "0")}:00${londonOffset(day, time)}` : day);

// ---------- descriptions ----------
export function clip(text: string, max = 158): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}

export function eventDescription(ev: SiteEvent): string {
  const where = ev.online ? "online" : [ev.venue, ev.area].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(", ");
  const lead = `${whenText(ev)}${where ? `, ${where}` : ""}.`;
  return clip(`${lead} ${ev.summary || `${ev.category} event in London.`}`);
}

// ---------- structured data ----------
function postalAddress(ev: SiteEvent) {
  const pc = ev.address.match(/\b([A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2})\b/i)?.[1]?.toUpperCase();
  return {
    "@type": "PostalAddress",
    streetAddress: (pc ? ev.address.replace(pc, "") : ev.address).replace(/[,\s]+$/, "") || ev.venue || undefined,
    addressLocality: ev.area || "London",
    addressRegion: "London",
    ...(pc ? { postalCode: pc } : {}),
    addressCountry: "GB",
  };
}

function priceOf(raw?: string): number | null {
  if (!raw) return null;
  if (/\bfree\b/i.test(raw)) return 0;
  const m = raw.replace(/,/g, "").match(/£\s?(\d+(?:\.\d{1,2})?)/);
  return m ? Number(m[1]) : null;
}

/** schema.org Event, following Google's event structured data guidelines. */
export function eventJsonLd(ev: SiteEvent, pageUrl: string, ended = false) {
  const multiDay = spanDays(ev) >= 1;
  const start = ev.recurring ? ev.start : iso(ev.start, ev.time);
  const end = ev.recurring
    ? ev.end
    : !multiDay && ev.endTime
      ? iso(ev.start, ev.endTime)
      : ev.end || ev.start; // Google recommends an endDate on every event
  const price = priceOf(ev.price);
  const location = ev.online
    ? { "@type": "VirtualLocation", url: ev.url || pageUrl }
    : {
        "@type": "Place",
        name: ev.venue || ev.area || "London",
        address: postalAddress(ev),
        ...(ev.lat != null && ev.lng != null ? { geo: { "@type": "GeoCoordinates", latitude: ev.lat, longitude: ev.lng } } : {}),
      };
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: ev.title,
    description: ev.summary || eventDescription(ev),
    startDate: start,
    ...(end ? { endDate: end } : {}),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: ev.online ? "https://schema.org/OnlineEventAttendanceMode" : "https://schema.org/OfflineEventAttendanceMode",
    location,
    // The event's own picture first, then its 1200x630 card (Google prefers several sizes).
    image: [...(ev.image ? [ev.image] : []), abs(`/events/${ev.slug}/opengraph-image`)],
    url: pageUrl,
    ...(ev.language ? { inLanguage: ev.language } : {}),
    ...(ev.url
      ? {
          offers: {
            "@type": "Offer",
            url: ev.url,
            ...(price != null ? { price, priceCurrency: "GBP" } : {}),
            // An ended event isn't on sale: leave availability out rather than claim InStock.
            ...(ended ? {} : { availability: "https://schema.org/InStock" }),
          },
        }
      : {}),
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: abs(it.path) })),
  };
}

export function siteJsonLd() {
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      // Google uses these if it won't use `name`; the hostname last, so it never falls back to "Vercel".
      alternateName: ["Turkish Events London", "TurkishEventsUK", new URL(SITE_URL).hostname],
      url: `${SITE_URL}/`,
      inLanguage: "en-GB",
      publisher: { "@id": `${SITE_URL}/#org` },
    },
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": `${SITE_URL}/#org`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      logo: abs("/apple-touch-icon.png"),
      sameAs: [INSTAGRAM_URL, KOFI_URL],
    },
  ];
}

/** Upcoming events as an ItemList of links to their own pages (the full Event markup lives there). */
export function eventListJsonLd(events: SiteEvent[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Upcoming Turkish events in London",
    itemListElement: events.slice(0, 100).map((e, i) => ({ "@type": "ListItem", position: i + 1, url: abs(`/events/${e.slug}`), name: e.title })),
  };
}

export function restaurantListJsonLd(list: Restaurant[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Turkish restaurants in London",
    itemListElement: list.map((r, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "Restaurant",
        name: r.name,
        url: abs(`/restaurants/${r.id}`),
        servesCuisine: "Turkish",
        address: {
          "@type": "PostalAddress",
          streetAddress: r.address.replace(r.postcode, "").replace(/[,\s]+$/, ""),
          addressLocality: r.area || "London",
          postalCode: r.postcode || undefined,
          addressCountry: "GB",
        },
        ...(r.lat != null && r.lng != null ? { geo: { "@type": "GeoCoordinates", latitude: r.lat, longitude: r.lng } } : {}),
        ...(r.price ? { priceRange: r.price } : {}),
        ...(r.phone ? { telephone: r.phone } : {}),
        ...(r.website ? { sameAs: [r.website] } : {}),
        ...(r.google_maps_url ? { hasMap: r.google_maps_url } : {}),
      },
    })),
  };
}
