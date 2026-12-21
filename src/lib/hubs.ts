/**
 * Landing pages that answer searches the event pages alone can't: one per category, one per part
 * of London, one per time window ("this weekend") and one per month of past events. Each is
 * server-rendered with its own title, intro and ItemList, and links to the others.
 */
import type { SiteEvent } from "@/lib/data";
import { getPastEvents, getUpcomingEvents, metres, todayLondon } from "@/lib/data";

// ---------- categories ----------
export interface CategoryHub { name: string; slug: string; title: string; intro: string }

const cat = (name: string, title: string, intro: string): CategoryHub => ({
  name,
  slug: name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
  title,
  intro,
});

export const CATEGORIES: CategoryHub[] = [
  cat("Music", "Turkish concerts and live music in London",
    "Turkish singers, bands and DJs playing London: arena shows, folk and fasıl nights, jazz and rock gigs, from the O2 to small bars."),
  cat("Party", "Turkish parties and club nights in London",
    "Turkish club nights, themed parties, New Year's Eve and student nights across London, from pop and arabesk to 90s nostalgia."),
  cat("Food & drink", "Turkish food and drink events in London",
    "Meyhane nights, supper clubs, tastings, brunches and pop-ups celebrating Turkish food and drink in London."),
  cat("Talk", "Turkish talks, lectures and book events in London",
    "Talks, panels, lectures and book launches on Turkey, its history, politics and culture, at universities, museums and community venues."),
  cat("Workshop", "Turkish workshops and classes in London",
    "Hands-on workshops in London: Turkish coffee, ebru marbling, cooking, ceramics, calligraphy, dance and language."),
  cat("Exhibition", "Turkish art and exhibitions in London",
    "Exhibitions by Turkish artists and shows about Anatolian and Ottoman art and history, in London galleries and museums."),
  cat("Film", "Turkish film screenings in London",
    "Turkish cinema in London: festival screenings, premieres, retrospectives and film nights with Q&As."),
  cat("Theatre & comedy", "Turkish theatre and comedy in London",
    "Turkish plays, stand-up comedy and stage shows in London, in Turkish and English."),
  cat("Festival", "Turkish festivals in London",
    "Turkish festivals, fairs and big community celebrations in and around London."),
  cat("Community", "Turkish community events in London",
    "Community gatherings, charity events, networking and meet-ups for Turkish speakers in London."),
  cat("Business", "Turkish business and networking events in London",
    "Business forums, trade expos and networking events for Turkish and British-Turkish professionals in London."),
  cat("Sport", "Turkish football and sport in London",
    "Turkish football screenings, matches and sports events in London, including the Turkish national team and Süper Lig derbies."),
  cat("Faith & spiritual", "Turkish faith and spiritual events in London",
    "Religious gatherings, sema ceremonies, Sufi music and spiritual talks for London's Turkish community."),
  cat("Official & embassy", "Turkish embassy and official events in London",
    "Events from the Turkish Embassy, consulate and official bodies in London: commemorations, receptions and public services."),
  cat("Tour", "Turkish-language tours and walks in London",
    "Guided tours and walks of London in Turkish, and tours on Ottoman and Turkish heritage in the city."),
  cat("Culture", "Turkish culture events in London",
    "Turkish cultural events in London that don't fit a single box: heritage days, readings, open days and more."),
];

export const categoryBySlug = (slug: string) => CATEGORIES.find((c) => c.slug === slug);
export const categoryByName = (name: string) => CATEGORIES.find((c) => c.name === name);
export const categoryHref = (name: string) => `/category/${categoryByName(name)?.slug ?? "culture"}`;

// ---------- parts of London ----------
export interface RegionHub { slug: string; name: string; title: string; intro: string }

export const REGIONS: RegionHub[] = [
  { slug: "central", name: "Central London", title: "Turkish events in central London",
    intro: "Turkish events in the West End, the City, Soho, Fitzrovia, Holborn and around: concerts, talks, exhibitions and nights out." },
  { slug: "north", name: "North London", title: "Turkish events in north London",
    intro: "North London is the heart of Turkish London: Green Lanes, Haringey, Enfield, Islington, Camden and beyond." },
  { slug: "east", name: "East London", title: "Turkish events in east London",
    intro: "Turkish events in Hackney, Dalston, Shoreditch, Hoxton, Stratford and the rest of east London." },
  { slug: "south", name: "South London", title: "Turkish events in south London",
    intro: "Turkish events south of the river: Greenwich, Southwark, Lambeth, Croydon and around." },
  { slug: "west", name: "West London", title: "Turkish events in west London",
    intro: "Turkish events in Kensington, Chelsea, Hammersmith, Ealing and the rest of west London." },
];

const CHARING_CROSS = { lat: 51.5073, lng: -0.1277 };
const CENTRAL_RADIUS_M = 3500;

/** Which part of London an event is in, from its coordinates; null for online or unplaced events. */
export function regionOf(e: Pick<SiteEvent, "lat" | "lng" | "online">): RegionHub | null {
  if (e.online || e.lat == null || e.lng == null) return null;
  if (metres(CHARING_CROSS.lat, CHARING_CROSS.lng, e.lat, e.lng) <= CENTRAL_RADIUS_M) return REGIONS[0]!;
  const dy = e.lat - CHARING_CROSS.lat;
  const dx = (e.lng - CHARING_CROSS.lng) * Math.cos((CHARING_CROSS.lat * Math.PI) / 180);
  const slug = Math.abs(dy) >= Math.abs(dx) ? (dy > 0 ? "north" : "south") : dx > 0 ? "east" : "west";
  return REGIONS.find((r) => r.slug === slug)!;
}
export const regionBySlug = (slug: string) => REGIONS.find((r) => r.slug === slug);

// ---------- time windows ----------
export interface WhenHub { slug: string; name: string; title: string; intro: string }

export const WHEN: WhenHub[] = [
  { slug: "today", name: "Today", title: "Turkish events in London today",
    intro: "Everything Turkish happening in London today, including exhibitions and shows that are on now." },
  { slug: "this-weekend", name: "This weekend", title: "Turkish events in London this weekend",
    intro: "Turkish concerts, parties, meyhane nights, talks and family days in London this weekend, Friday to Sunday." },
  { slug: "this-week", name: "This week", title: "Turkish events in London this week",
    intro: "What's on for the Turkish community in London between today and Sunday." },
  { slug: "next-week", name: "Next week", title: "Turkish events in London next week",
    intro: "Plan ahead: Turkish events in London from next Monday to Sunday." },
];
export const whenBySlug = (slug: string) => WHEN.find((w) => w.slug === slug);

const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const weekday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay(); // 0 Sunday

/** First and last day (inclusive) a time window covers, counted from today in London. */
export function windowRange(slug: string, today: string): [string, string] {
  const wd = weekday(today);
  const toSunday = (7 - wd) % 7;
  switch (slug) {
    case "today": return [today, today];
    case "this-weekend": return [wd === 0 || wd === 6 ? today : addDays(today, 5 - wd < 0 ? 0 : 5 - wd), addDays(today, toSunday)];
    case "this-week": return [today, addDays(today, toSunday)];
    case "next-week": return [addDays(today, toSunday + 1), addDays(today, toSunday + 7)];
    default: return [today, today];
  }
}

/** Events running on any day in [from, to], including long-running ones already open. */
export const inWindow = (events: SiteEvent[], [from, to]: [string, string]) =>
  events.filter((e) => e.start <= to && (e.end || e.start) >= from);

// ---------- months ----------
const fmtMonth = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
export const monthName = (ym: string) => fmtMonth.format(new Date(`${ym}-15T12:00:00Z`));
export const isMonth = (s: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(s);

// ---------- data shared by the landing pages ----------

export async function getBrowseData() {
  const [upcoming, past] = await Promise.all([getUpcomingEvents(), getPastEvents()]);
  const today = todayLondon();
  const months = [...new Set(past.map((e) => e.start.slice(0, 7)))].sort().reverse();
  const windowCounts = Object.fromEntries(WHEN.map((w) => [w.slug, inWindow(upcoming, windowRange(w.slug, today)).length]));
  return { upcoming, past, today, months, windowCounts };
}
