# Turkish Events UK: the Daily Feed

The daily feed of Turkish events across the UK, currently covering London, refreshed every morning. It covers concerts and club nights, meyhane, talks and workshops, film and theatre, football matches and screenings and other sport, festivals, exhibitions, faith, embassy and community events. It has list, calendar and map views, and the same category colours run through filters, events, calendar entries and map pins.

- **List view:** events grouped by day. Exhibitions and courses that are already running sit under "On now". Each event has a link to its page and a "+ Calendar" (Google Calendar) button.
- **Calendar view:** month grid starting on Monday. Click a day to see its events. On phones, days show dots instead of titles.
- **Event pages:** each event has its own shareable, search-friendly page (`/events/<slug>`) with the full description, a map, Add to calendar / Venue on map / Copy link / View, more events of the same type, and **well-known Turkish restaurants nearby** (hand-picked from London food guides; see [RESTAURANTS.md](RESTAURANTS.md)).
- **Map view:** one pin per venue, grouped into clusters when zoomed out. Click a pin for an info box with each event's date, time, summary, a details link, an add-to-calendar link and an "Open in Google Maps" link. Grey pins are exhibitions and courses.
- **Quick date filters:** Any time, Today, Tomorrow, This weekend (Friday to Sunday), This week, Next week and This month.
- **Filters:** click a selected filter again (or its ✕) to clear it. The heading above the results describes the current selection, for example "Parties this weekend" with the dates and count.
- **Search, date and category filters** work in all three views and are kept in the URL, for example `?when=weekend&cat=Party&view=map`, so a filtered view can be shared.
- **Google Maps:** every in-person event has a pin icon that opens its venue in Google Maps.
- **Ended events** never disappear: they leave the lists, map and search, but their pages stay online marked as ended, and stay in the sitemap.
- The page also has a dark mode.

## How it works

- **Next.js** (App Router) on Vercel renders every page on the server, with full metadata, Open Graph tags, JSON-LD (Event, ItemList, Restaurant, BreadcrumbList, WebSite) and a generated `sitemap.xml` and `robots.txt`. Pages are regenerated from Directus every 15 minutes. The interactive parts (filters, calendar, maps) are the original scripts in `public/js/`, loaded after the page renders.
- **Directus** holds all the content, in the collections under the `turkish_events_uk` folder (all prefixed `teu_`). The site reads them with a read-only token; the jobs write with a separate service token.

| Collection | What it holds |
| --- | --- |
| `teu_events` | Every event ever listed: `published` (live), `archived` (ended or dropped out; page kept) or `hidden` (excluded) |
| `teu_curated_events` | Hand-checked events from sources other than Eventbrite |
| `teu_exclusions` | Eventbrite ids or URLs to hide (false matches) |
| `teu_category_overrides` | Rules that fix wrong categories |
| `teu_image_cache` | Event page images already looked up |
| `teu_restaurants` | Hand-picked Turkish restaurants (see RESTAURANTS.md) |
| `teu_instagram_posts` | Which events were posted to Instagram |
| `teu_pages` | Editable page text (About) |
| `teu_settings` | Feed update time and count, restaurant list criteria |

## Files

| Path | What it is |
| --- | --- |
| `src/app/` | The pages: `/`, `/events/[slug]`, `/explore`, `/restaurants`, `/advent`, `/about`, `sitemap.xml`, `robots.txt`, and the `/data/events.json` and `/data/restaurants.json` feeds |
| `src/lib/` | Directus client, data loading and SEO helpers |
| `public/` | CSS, images and the browser scripts in `public/js/` |
| `scripts/update_events.py` | Scrapes Eventbrite, fixtures and Londra Kültür Kulübü, filters for Turkish events, merges curated events, geocodes by postcode and syncs `teu_events` |
| `scripts/teu_data.py` | Exports and imports the hand-edited lists (curated, excluded, overrides, restaurants) as JSON |
| `scripts/teu_directus.py`, `scripts/teu_directus.js` | Small Directus clients for the jobs |
| `scripts/directus/apply-schema.ts` | Creates or updates the Directus collections, roles and tokens (re-runnable) |
| `REFRESH.md`, `RESTAURANTS.md` | Steps for the scheduled refreshes |

## Settings

| Where | Name | What |
| --- | --- | --- |
| Vercel | `DIRECTUS_URL` | Directus address |
| Vercel | `DIRECTUS_TOKEN` | "Turkish Events UK Site" token (read-only) |
| Vercel (optional) | `GOOGLE_SITE_VERIFICATION` | Google Search Console verification code |
| GitHub Actions secret | `DIRECTUS_TOKEN` | "Turkish Events UK Service" token (read/write on `teu_*`), for the daily and Instagram workflows |

## Updating

```bash
DIRECTUS_TOKEN=... python3 scripts/update_events.py
```

The data is refreshed every morning, straight into Directus. The site picks it up within 15 minutes; nothing is committed.

- **06:47 London, scheduled Claude task:** follows [REFRESH.md](REFRESH.md). It runs the scraper, searches other sources (Yunus Emre Institute, Anglo-Turkish Society, community press, venues and more) for new events, adds them to the curated events, and re-runs the scraper.
- **GitHub Actions** ([`.github/workflows/daily-scrape.yml`](.github/workflows/daily-scrape.yml)) can run the same scraper, but it is disabled: Eventbrite blocks requests from GitHub's servers (HTTP 429), so every run failed. Re-enable it under Actions → Daily events refresh → Enable workflow if that changes; it needs the `DIRECTUS_TOKEN` secret.

## Search engines

- Google reads `/sitemap.xml` (every event, including ended ones). The site is verified in Search Console.
- Landing pages (`src/lib/hubs.ts`, `src/components/hub.tsx`), all server-rendered and in the sitemap:
  - `/events`: index of the pages below
  - `/whats-on/today|this-weekend|this-week|next-week`
  - `/category/<type>`: one per category, with past events of that type
  - `/london/central|north|east|south|west`: part of London, worked out from each event's coordinates
  - `/archive` and `/archive/YYYY-MM`: ended events by month, so their pages stay linked
  - A category or area with no events at all is `noindex` and left out of the sitemap.
- Place pages (`src/lib/places.ts`), also in the sitemap:
  - `/restaurants/<id>`: one per restaurant, with `Restaurant` structured data, nearby events and nearby restaurants
  - `/venues` and `/venues/<slug>`: event venues with at least two events (upcoming or past), grouped by name and merged with address-only spellings within 40 m
- Turkish landing pages (`src/lib/i18n.ts`): `/tr`, `/tr/ne-zaman/<when>`, `/tr/kategori/<type>`, `/tr/londra/<area>`. Each is paired with its English page through `hreflang` (in the page head and the sitemap); event pages stay in their original language.
- Bing, Yandex and other IndexNow engines are told about new and archived event pages at the end of each refresh (`indexnow()` in `scripts/update_events.py`). The key is public by design and served at `/d4a81eb03d4823d2518942b507d682a1.txt`.
- **Moving to a custom domain:** add the domain to the Vercel project, then set `NEXT_PUBLIC_SITE_URL` (Vercel) and `SITE_URL` (refresh task) to `https://<domain>` and redeploy. Canonical URLs, the sitemap and structured data switch to the new domain, and `turkish-events-uk.vercel.app` redirects there permanently (308). Then add the domain in Search Console and use its *Change of address* tool.

## Development

```bash
pnpm install
DIRECTUS_TOKEN=<site token> pnpm dev
```

`pnpm build` needs the same token. `pnpm directus:apply-schema` (with an admin `DIRECTUS_TOKEN`) creates or updates the Directus collections and permissions.
