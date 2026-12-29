import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { claimPath } from "@/lib/ownership";
import {
  CalIcon, DataBlob, ExtIcon, Styles, JsonLd, LEAFLET, LEAFLET_CSS, LinkIcon, PinIcon, SiteFooter, SiteNav, SupportCard,
} from "@/components/chrome";
import { SponsorTag, catStyle, eventHref } from "@/components/event-list";
import { LegacyScripts } from "@/components/legacy-scripts";
import { OrganiserExtras } from "@/components/event-extras";
import { getEventExtras, getRestaurantSlots, PAIR_RADIUS_M } from "@/lib/sponsors";
import {
  type SiteEvent, getEventBySlug, getRestaurants, getUpcomingEvents, metres, nearbyRestaurants, todayLondon,
} from "@/lib/data";
import { breadcrumbJsonLd, clip, eventDescription, eventJsonLd, placeText, shortDate, spanDays, titleDate, whenText } from "@/lib/seo";
import { abs, OG_BASE } from "@/lib/site";
import { categoryHref, regionOf } from "@/lib/hubs";
import { restaurantHref, venueHrefFor } from "@/lib/places";

export const revalidate = 900; // seconds
export const dynamicParams = true; // archived events are rendered on first visit, then cached

export async function generateStaticParams() {
  const events = await getUpcomingEvents();
  return events.map((e) => ({ slug: e.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const ev = await getEventBySlug((await params).slug);
  if (!ev) return { title: "Event not found", robots: { index: false } };
  // "Queer Meyhane · 23 Dec 2026, Hoxton": what, when (with the year) and where in one line.
  const when = ev.recurring ? "" : ` · ${titleDate(ev.start)}`;
  const area = !ev.online && ev.area && !ev.title.toLowerCase().includes(ev.area.toLowerCase()) ? `, ${ev.area}` : "";
  const title = `${ev.title}${when}`.length + area.length <= 70 ? `${ev.title}${when}${area}` : clip(`${ev.title}${when}`, 70);
  const description = eventDescription(ev);
  const path = eventHref(ev);
  // A 1200x630 card per event (opengraph-image.tsx): the events' own images come in all shapes.
  const card = { url: `${path}/opengraph-image`, width: 1200, height: 630, alt: ev.title };
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      ...OG_BASE,
      url: path,
      title: ev.title,
      description,
      images: [card],
    },
    twitter: { card: "summary_large_image", title: ev.title, description, images: [card] },
  };
}

const UTM = { utm_source: "turkish-events-uk", utm_medium: "referral" };
function withUtm(raw: string) {
  try {
    const u = new URL(raw);
    for (const [k, v] of Object.entries(UTM)) if (!u.searchParams.has(k)) u.searchParams.set(k, v);
    return u.toString();
  } catch {
    return "";
  }
}
const hostOf = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return "the organiser's site";
  }
};
const hasPlace = (e: SiteEvent) => !e.online && Boolean(e.venue || e.address || e.lat != null);
const mapsSearch = (text: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(text)}`;
const venueQuery = (e: SiteEvent) => `${[e.venue, e.address].filter(Boolean).join(", ")}, London`;

function gcalLink(e: SiteEvent) {
  const d = (s: string) => s.replace(/-/g, "");
  const next = (s: string) => {
    const x = new Date(`${s}T12:00:00Z`);
    x.setUTCDate(x.getUTCDate() + 1);
    return x.toISOString().slice(0, 10);
  };
  const dates =
    e.time && spanDays(e) < 2
      ? `${d(e.start)}T${e.time.replace(":", "")}00/${d(e.start)}T${e.time.replace(":", "")}00`
      : `${d(e.start)}/${d(next(e.end || e.start))}`;
  const p = new URLSearchParams({
    action: "TEMPLATE", text: e.title, dates, ctz: "Europe/London",
    location: [e.venue, e.address].filter(Boolean).join(", "), details: `${e.summary || ""}\n\n${e.url || ""}`,
  });
  return `https://calendar.google.com/calendar/render?${p}`;
}
/** Up to n upcoming events: same category first, then same area, then the soonest. */
function relatedEvents(ev: SiteEvent, upcoming: SiteEvent[], n: number) {
  const others = upcoming.filter((e) => e.id !== ev.id);
  const picked: SiteEvent[] = [];
  const add = (list: SiteEvent[]) => { for (const e of list) if (picked.length < n && !picked.includes(e)) picked.push(e); };
  add(others.filter((e) => e.category === ev.category));
  if (ev.area && !ev.online) add(others.filter((e) => e.area === ev.area));
  add(others);
  return picked;
}
const walk = (m: number) => Math.max(1, Math.round((m * 1.3) / 80));
const distLabel = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);

export default async function EventPage({ params }: Props) {
  const ev = await getEventBySlug((await params).slug);
  if (!ev) notFound();
  const [upcoming, restaurants] = await Promise.all([getUpcomingEvents(), getRestaurants()]);
  const today = todayLondon();
  const ended = ev.status === "archived" || (ev.end || ev.start) < today;
  const long = spanDays(ev) >= 2;
  const place = placeText(ev);
  const [extras, pairSlots] = await Promise.all([getEventExtras(ev.id), ended ? null : getRestaurantSlots(today)]);
  // Format 5: the nearest paid restaurant within a short walk, shown above the usual list.
  const pair = pairSlots && ev.lat != null && ev.lng != null && !ev.online
    ? restaurants
        .filter((r) => pairSlots.has(r.id) && r.lat != null && r.lng != null)
        .map((r) => ({ r, m: metres(ev.lat!, ev.lng!, r.lat!, r.lng!), slot: pairSlots.get(r.id)! }))
        .filter((x) => x.m <= PAIR_RADIUS_M)
        .sort((a, b) => a.m - b.m)[0] ?? null
    : null;
  const nearbyAll = nearbyRestaurants(ev, restaurants);
  const nearby = pair ? { ...nearbyAll, list: nearbyAll.list.filter((r) => r.id !== pair.r.id) } : nearbyAll;
  const more = relatedEvents(ev, upcoming, 6);
  const region = regionOf(ev);
  const venueHref = await venueHrefFor(ev);
  const pageUrl = abs(eventHref(ev));
  const showMap = hasPlace(ev) && ev.lat != null && ev.lng != null;

  return (
    <>
      <JsonLd
        data={[
          eventJsonLd(ev, pageUrl, ended),
          breadcrumbJsonLd([
            { name: "Events", path: "/events" },
            { name: ev.category, path: categoryHref(ev.category) },
            { name: ev.title, path: eventHref(ev) },
          ]),
        ]}
      />
      <Styles sheets={["/style.css", "/nav.css", ...(showMap ? LEAFLET_CSS : [])]} />
      <a className="skip" href="#content">Skip to content</a>
      <SiteNav active={null} />
      <header className="masthead masthead-slim">
        <div className="lattice" aria-hidden="true" />
        <div className="wrap masthead-inner">
          <p className="masthead-title"><a className="home-link" href="/">Turkish Events UK</a></p>
          <p className="lede">The daily feed of Turkish events across the UK, currently covering London.</p>
        </div>
      </header>

      <main className="wrap event-page" id="content" tabIndex={-1}>
        <nav className="crumbs" aria-label="Breadcrumb">
          <ol>
            <li><a href="/events">Events</a></li>
            <li><a href={categoryHref(ev.category)}>{ev.category}</a></li>
            {region ? <li><a href={`/london/${region.slug}`}>{region.name}</a></li> : null}
            <li aria-current="page">{ev.title}</li>
          </ol>
        </nav>
        <div id="eventRoot">
          {ended ? (
            <div className="ended-note" role="note">
              <strong>This event has ended or is no longer listed.</strong> We keep its page for reference.{" "}
              <a href="/">See what&apos;s on now</a>
              {more.length ? <> or browse similar upcoming events below.</> : "."}
            </div>
          ) : null}
          <article className="event-detail event-layout" style={catStyle(ev.category)}>
            <div className="event-head">
              {ev.image ? (
                <span className="hero-media has-img">
                  <img className="ev-bg" src={ev.image} alt="" aria-hidden="true" decoding="async" referrerPolicy="no-referrer" />
                  <img className="ev-img" src={ev.image} alt={ev.title} decoding="async" referrerPolicy="no-referrer" fetchPriority="high" />
                </span>
              ) : (
                <span className="hero-media ph" data-cat={ev.category} />
              )}
              <p className="ev-tag cat"><a href={categoryHref(ev.category)}><span className="dot" aria-hidden="true" />{ev.category}</a></p>
              <SponsorTag e={ev} />
              {extras ? <span className="org-tag"><span aria-hidden="true">✓</span>Updated by the organiser</span> : null}
              <h1 className="event-title">{ev.title}</h1>
            </div>

            <aside className="event-card" aria-label="Event details">
              <dl className="event-facts">
                <div>
                  <dt>When</dt>
                  <dd>
                    <time dateTime={ev.start}>{whenText(ev)}</time>
                    {long && !ev.recurring && !ended && ev.start <= today ? " (on now)" : ""}
                  </dd>
                </div>
                <div>
                  <dt>Where</dt>
                  <dd>
                    {hasPlace(ev) ? <a href={mapsSearch(venueQuery(ev))} target="_blank" rel="noopener">{place}</a> : place}
                    {venueHref ? <><br /><a className="venue-more" href={venueHref}>More events at {ev.venue}</a></> : null}
                  </dd>
                </div>
                {ev.price ? <div><dt>Price</dt><dd>{ev.price}</dd></div> : null}
                {ev.duration ? <div><dt>Duration</dt><dd>{ev.duration}</dd></div> : null}
                {ev.language ? <div><dt>Language</dt><dd>{ev.language}</dd></div> : null}
                {extras?.ageLimit ? <div><dt>Age</dt><dd>{extras.ageLimit}</dd></div> : null}
                {extras?.accessibility ? <div><dt>Access</dt><dd>{extras.accessibility}</dd></div> : null}
                {ev.source ? <div><dt>Listed by</dt><dd>{ev.source}</dd></div> : null}
              </dl>
              {ev.url && !ended ? (
                <div className="origin-cta" id="ticketCta">
                  {ev.sponsor?.offer || ev.sponsor?.code ? (
                    <div className="promo" data-sponsor-id={ev.id} data-sponsor="offer">
                      <p className="promo-head"><span aria-hidden="true">★ </span>Reader offer{ev.sponsor.offer ? `: ${ev.sponsor.offer}` : ""}</p>
                      {ev.sponsor.code ? (
                        <p className="promo-code">
                          <code id="promoCode">{ev.sponsor.code}</code>
                          <button type="button" className="act" id="promoCopy" data-umami-event="promo-copy" data-umami-event-event={ev.id}>Copy code</button>
                        </p>
                      ) : null}
                      {ev.sponsor.until ? <p className="promo-until">Until {shortDate(ev.sponsor.until)}. Use it on the ticket page.</p> : null}
                    </div>
                  ) : null}
                  <a className="origin-btn" href={withUtm(ev.url)} target="_blank" rel={ev.sponsor?.kind === "featured" ? "sponsored noopener" : "noopener"}
                    {...(ev.sponsor ? { "data-umami-event": "sponsor-ticket", "data-umami-event-event": ev.id, "data-umami-event-kind": ev.sponsor.kind } : {})}>Tickets and booking<ExtIcon /></a>
                  <p>On {hostOf(ev.url)}, which has the latest details. Opens in a new tab.</p>
                </div>
              ) : null}
              <div className="ev-actions event-actions">
                {!ended ? (
                  <a className="act" href={gcalLink(ev)} target="_blank" rel="noopener">
                    <CalIcon /><span className="long">Add to calendar</span><span className="short" aria-hidden="true">Calendar</span>
                  </a>
                ) : null}
                {hasPlace(ev) ? (
                  <a className="act" href={mapsSearch(venueQuery(ev))} target="_blank" rel="noopener">
                    <PinIcon /><span className="long">Venue on map</span><span className="short" aria-hidden="true">Map</span>
                  </a>
                ) : null}
                <button type="button" className="act" id="copyLink">
                  <LinkIcon /><span className="long">Copy link</span><span className="short" aria-hidden="true">Link</span>
                </button>
              </div>
              <p className="copy-status" id="copyStatus" role="status"></p>
            </aside>

            <div className="event-body">
              {ev.summary && ev.summary.trim().toLowerCase() !== ev.title.trim().toLowerCase() ? (
                <div className="event-desc">
                  <h2>About this event</h2>
                  <p>{ev.summary}</p>
                  {ev.sponsor ? (
                    <p className="sp-note">
                      {ev.sponsor.kind === "featured"
                        ? <>This event is <strong>sponsored</strong>: the organiser paid for it to appear first on its day. The details come from the organiser&apos;s page as for every other event. <a href="/advertise">How sponsorship works</a></>
                        : <>This is a <strong>community pick</strong>: a free highlight we give each week to charities, schools and volunteer groups. <a href="/advertise">How it works</a></>}
                    </p>
                  ) : null}
                  {!ended ? (
                    <p className="event-check">Details can change. Check the organiser&apos;s page with <strong>Tickets and booking</strong> before you go or buy tickets.</p>
                  ) : ev.url ? (
                    <p className="event-check">Original listing: <a href={ev.url} target="_blank" rel="noopener nofollow">{hostOf(ev.url)}</a> (it may no longer be online).</p>
                  ) : null}
                </div>
              ) : null}
              {extras ? <OrganiserExtras x={extras} title={ev.title} /> : null}
            </div>
          </article>

          {ev.url && !ended ? (
            <div className="ticket-bar" aria-hidden="true">
              <span className="ticket-bar-when">
                <b>{ev.recurring ? "Any day" : long ? `Until ${shortDate(ev.end)}` : shortDate(ev.start)}</b>
                {ev.price ? <span>{clip(ev.price, 28)}</span> : ev.time ? <span>{ev.time}</span> : null}
              </span>
              <a className="origin-btn" href={withUtm(ev.url)} target="_blank" rel={ev.sponsor?.kind === "featured" ? "sponsored noopener" : "noopener"} tabIndex={-1}
                {...(ev.sponsor ? { "data-umami-event": "sponsor-ticket", "data-umami-event-event": ev.id, "data-umami-event-kind": ev.sponsor.kind } : {})}>Tickets<ExtIcon /></a>
            </div>
          ) : null}

          {showMap ? (
            <section className="event-section" aria-labelledby="mapTitle">
              <h2 id="mapTitle">Venue{nearby.list.length ? " and nearby Turkish restaurants" : ""}</h2>
              <div id="eventMap" className="event-map" role="region" aria-label={`Map of the venue${nearby.list.length ? " and nearby restaurants" : ""}`}></div>
            </section>
          ) : null}

          {pair ? (
            <section className="event-section pair" aria-labelledby="pairTitle" data-sponsor="restaurant" data-sponsor-id={pair.r.id}>
              <h2 id="pairTitle">Eat before the event</h2>
              <div className="pair-card">
                <span className="sp-tag"><span aria-hidden="true">★</span>Sponsored</span>
                <h3><a href={restaurantHref(pair.r)}>{pair.r.name}</a></h3>
                <p className="rest-meta">{pair.r.style ? `${pair.r.style}, ` : ""}{distLabel(pair.m)} from the venue (about {walk(pair.m)} min walk)</p>
                {pair.slot.offer || pair.slot.code ? (
                  <p className="sp-offer"><b>Reader offer:</b> {pair.slot.offer}{pair.slot.code ? <> · code <code>{pair.slot.code}</code></> : null}{pair.slot.until ? ` (until ${shortDate(pair.slot.until)})` : ""}</p>
                ) : null}
                <p className="rest-links">
                  <a href={pair.r.google_maps_url || mapsSearch(`${pair.r.name}, ${pair.r.address}, London`)} target="_blank" rel="sponsored noopener" data-umami-event="pair-directions" data-umami-event-restaurant={pair.r.id}><PinIcon />Directions</a>
                  {pair.r.website ? <a href={pair.r.website} target="_blank" rel="sponsored noopener" data-umami-event="pair-website" data-umami-event-restaurant={pair.r.id}><ExtIcon />Website</a> : null}
                  {pair.r.phone ? <a href={`tel:${pair.r.phone.replace(/[^+\d]/g, "")}`} data-umami-event="pair-phone" data-umami-event-restaurant={pair.r.id}>Call</a> : null}
                </p>
              </div>
            </section>
          ) : null}

          {nearby.list.length ? (
            <section className="event-section" aria-labelledby="restTitle">
              <h2 id="restTitle">Turkish restaurants nearby</h2>
              <p className="section-note">
                Well-known Turkish places picked from London food guides, nearest first, for a meal before or after. {nearby.note} Distances are approximate; check opening hours before you go.
              </p>
              <ol className="rest-list">
                {nearby.list.map((r, i) => (
                  <li className="rest" key={r.id}>
                    <span className="rest-num" aria-hidden="true">{i + 1}</span>
                    <div className="rest-main">
                      <h3><a href={restaurantHref(r)}>{r.name}</a></h3>
                      <p className="rest-meta">{r.area}, {distLabel(r.m)} away (about {walk(r.m)} min walk)</p>
                      {r.note ? <p className="rest-note">{r.note}</p> : null}
                      <p className="rest-links">
                        <a href={r.google_maps_url || mapsSearch(`${r.name}, ${r.address}, London`)} target="_blank" rel="noopener"><PinIcon />Directions</a>
                        {r.website ? <a href={r.website} target="_blank" rel="noopener"><ExtIcon />Website</a> : null}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {more.length ? (
            <section className="event-section" aria-labelledby="moreTitle">
              <h2 id="moreTitle">{ended ? "Coming up instead" : "More events like this"}</h2>
              <p className="section-note">
                More in <a href={categoryHref(ev.category)}>{ev.category.toLowerCase()}</a>
                {region ? <>, <a href={`/london/${region.slug}`}>{region.name}</a></> : null}
                {" "}or <a href="/whats-on/this-weekend">this weekend</a>.
              </p>
              <ul className="more-list">
                {more.map((e) => (
                  <li style={catStyle(e.category)} key={e.id}>
                    <a href={eventHref(e)}>{e.title}</a>
                    <span>{e.category} · {shortDate(e.start)}{e.venue ? `, ${e.venue}` : ""}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <SupportCard id="eventSupport">
            <p>Every morning this site checks dozens of event pages so you don&apos;t have to. It&apos;s free, has no ads and is run by one person in spare time. A coffee on Ko&#8209;fi keeps it going.</p>
          </SupportCard>
        </div>
        {!ended ? (
          <aside className="claim-cta" aria-label="For the organiser">
            <p><strong>Are you the organiser?</strong> Claim this event to fix its details, times, price or ticket link. We check every claim and change by hand.</p>
            <a className="act" href={claimPath("event", ev.id)} rel="nofollow">Claim this listing</a>
          </aside>
        ) : null}
      </main>

      <SiteFooter active={null}>
        Listings are gathered automatically from public event pages and refreshed every morning. Dates, times, prices and availability can change or contain errors, so always check the organiser&apos;s page before you go or buy tickets: use <strong>Tickets and booking</strong>.
      </SiteFooter>

      <DataBlob
        data={{
          page: {
            event: { title: ev.title, venue: ev.venue, address: ev.address, category: ev.category, lat: ev.lat, lng: ev.lng, map: showMap },
            nearby: nearby.list.map((r) => ({ name: r.name, address: r.address, note: r.note, lat: r.lat, lng: r.lng })),
          },
        }}
      />
      <LegacyScripts src={[...(showMap ? LEAFLET : []), "/js/icons.js", "/js/locate.js", "/js/event.js"]} />
    </>
  );
}
