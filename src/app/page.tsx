import type { Metadata } from "next";
import { Styles, IgCard, IgIcon, CupIcon, JsonLd, SiteFooter, SiteNav, SupportCard } from "@/components/chrome";
import { EventList, catStyle, eventHref } from "@/components/event-list";
import { BrowseLinks, LinkPills } from "@/components/hub";
import { type SiteEvent } from "@/lib/data";
import { categoryHref, getBrowseData } from "@/lib/hubs";
import { shortDate } from "@/lib/seo";
import { LegacyScripts } from "@/components/legacy-scripts";
import { getDontMiss } from "@/lib/sponsors";
import { getUpcomingEvents, todayLondon } from "@/lib/data";
import { eventListJsonLd, siteJsonLd } from "@/lib/seo";
import { INSTAGRAM_URL, KOFI_URL, OG_BASE } from "@/lib/site";

export const revalidate = 900; // seconds; matches REVALIDATE in lib/directus.ts

export const metadata: Metadata = {
  title: { absolute: "Turkish Events UK: Turkish events in London, updated daily" },
  description:
    "What's on for the Turkish community in London: concerts, club nights, meyhane, talks, workshops, film, theatre, football, festivals, exhibitions, faith, embassy and community events. Refreshed every morning.",
  alternates: { canonical: "/", languages: { "en-GB": "/", tr: "/tr", "x-default": "/" } },
  openGraph: {
      ...OG_BASE,
    url: "/",
    title: "Turkish Events UK: the Daily Feed",
    description: "Concerts, club nights, talks, workshops, film, theatre, sport, festivals, exhibitions and community events across Turkish London, refreshed every morning.",
  },
};

const BIG = ["Music", "Festival", "Theatre & comedy", "Exhibition", "Party", "Food & drink"];

/** "Don't miss": up to 4 pictured events in the next 6 weeks, headline types first, one per type. */
function picks(events: SiteEvent[], today: string, booked: string[] = []): (SiteEvent & { dontMiss?: boolean })[] {
  const until = new Date(`${today}T12:00:00Z`);
  until.setUTCDate(until.getUTCDate() + 42);
  const end = until.toISOString().slice(0, 10);
  const pool = events
    .filter((e) => e.image && !e.recurring && e.start >= today && e.start <= end)
    .sort((a, b) => (BIG.indexOf(a.category) + 1 || 99) - (BIG.indexOf(b.category) + 1 || 99) || a.start.localeCompare(b.start));
  // Format 2: at most one sponsored card, always first; the other three stay editorial.
  const paid = booked.map((id) => events.find((e) => e.id === id && e.image && e.start <= end)).find(Boolean);
  const seen = new Set<string>();
  const editorial = pool.filter((e) => e.id !== paid?.id && !seen.has(e.category) && seen.add(e.category)).slice(0, paid ? 3 : 4).sort((a, b) => a.start.localeCompare(b.start));
  return paid ? [{ ...paid, dontMiss: true }, ...editorial] : editorial;
}

export default async function Home() {
  const [events, browse] = await Promise.all([getUpcomingEvents(), getBrowseData()]);
  const today = todayLondon();
  const featured = picks(events, today, await getDontMiss(today));
  const topCats = [...new Set(events.map((e) => e.category))]
    .map((c) => ({ c, n: events.filter((e) => e.category === c).length }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 4);
  return (
    <>
      <JsonLd data={[...siteJsonLd(), eventListJsonLd(events)]} />
      <Styles />
      <a className="skip" href="#results">Skip to events</a>
      <SiteNav active="events" />

      <header className="masthead">
        <div className="lattice" aria-hidden="true" />
        <div className="wrap masthead-inner">
          <h1>Turkish events in London</h1>
          <p className="lede">
            <strong>{events.length} upcoming, {browse.windowCounts["this-week"] ?? 0} this week.</strong> Concerts, club nights, meyhane, talks, workshops, film, theatre, football, festivals and community gatherings, refreshed every morning by Turkish Events UK.
          </p>
          <LinkPills
            label="Quick links"
            links={[
              { label: "Today", href: "/whats-on/today", count: browse.windowCounts.today },
              { label: "This weekend", href: "/whats-on/this-weekend", count: browse.windowCounts["this-weekend"] },
              ...topCats.map(({ c, n }) => ({ label: c, href: categoryHref(c), count: n })),
              { label: "North London", href: "/london/north" },
            ]}
          />
          <div className="masthead-meta">
            <p className="updated" id="updated"></p>
            <a className="support-link" href="/tr" hrefLang="tr" lang="tr">Türkçe</a>
            <a className="support-link" href={KOFI_URL} target="_blank" rel="noopener"><CupIcon />Support on Ko-fi</a>
            <a className="support-link ig-link" href={INSTAGRAM_URL} target="_blank" rel="noopener"><IgIcon />Follow @turkish.events.uk</a>
          </div>
          <ul className="kpis" id="kpis" aria-label="At a glance"></ul>
        </div>
      </header>

  <div className="controls">
    <div className="wrap">
      <div className="toolbar">
        <label className="search">
          <span className="sr">Search events</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Zm5.3-2.2L21 21" /></svg>
          <input id="q" type="search" placeholder="Search events" autoComplete="off" />
          <button type="button" className="search-clear" id="qClear" aria-label="Clear search" hidden><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7m0-7l-7 7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></button>
        </label>
        <div className="filters" role="group" aria-label="Filters">
          <div className="select-field" id="whenField">
            <label className="sr" htmlFor="whenSel">When</label>
            <svg className="field-icon" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></g></svg>
            <select id="whenSel"></select>
            <button type="button" className="select-clear" id="whenClear" aria-label="Clear date filter" hidden><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7m0-7l-7 7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></button>
          </div>
          <div className="select-field" id="catField">
            <label className="sr" htmlFor="catSel">Type of event</label>
            <span className="field-dot" id="catDot" aria-hidden="true"></span>
            <select id="catSel"></select>
            <button type="button" className="select-clear" id="catClear" aria-label="Clear type filter" hidden><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7m0-7l-7 7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></button>
          </div>
        </div>
        <div className="seg" role="tablist" aria-label="View">
          <button role="tab" data-view="list" aria-selected="true">List</button>
          <button role="tab" data-view="calendar" aria-selected="false">Calendar</button>
          <button role="tab" data-view="map" aria-selected="false">Map</button>
        </div>
        <button type="button" className="mode-btn" id="modeBtn" aria-describedby="modeHint">
          <svg className="ico-pills" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="2.5" y="5" width="8" height="5" rx="2.5" /><rect x="12.5" y="5" width="9" height="5" rx="2.5" /><rect x="2.5" y="14" width="11" height="5" rx="2.5" /><rect x="15.5" y="14" width="6" height="5" rx="2.5" /></g></svg>
          <svg className="ico-menus" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="2.5" y="4" width="19" height="6.5" rx="2" /><path d="m15.5 6.6 1.5 1.5 1.5-1.5" /><rect x="2.5" y="13.5" width="19" height="6.5" rx="2" /><path d="m15.5 16.1 1.5 1.5 1.5-1.5" /></g></svg>
          <span className="mode-label"></span>
        </button>
        <span className="sr" id="modeHint">Switches the filters between dropdown menus and pill buttons</span>
      </div>
      <div className="pill-filters">
        <div id="when" className="chips" role="group" aria-label="When"></div>
        <div id="chips" className="chips cats" role="group" aria-label="Type of event"></div>
      </div>
    </div>
  </div>

  <main className="wrap" id="results" tabIndex={-1}>
    {featured.length ? (
      <section className="strip picks" aria-labelledby="picksTitle">
        <div className="strip-head">
          <h2 className="section-title" id="picksTitle">Don&apos;t miss</h2>
          <p className="section-note">Headline events in the next few weeks</p>
        </div>
        <div className="tiles">
          {featured.map((e) => (
            <a className={`tile${e.dontMiss ? " sp" : ""}`} style={catStyle(e.category)} href={eventHref(e)} key={e.id}
              {...(e.dontMiss ? { "data-sponsor": "dontmiss", "data-sponsor-id": e.id } : {})}>
              <span className="tile-media has-img"><img className="ev-img" src={e.image} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" /></span>
              <span className="tile-body">
                {e.dontMiss ? <span className="sp-tag"><span aria-hidden="true">★</span>Sponsored</span> : null}
                <span className="tile-title">{e.title}</span>
                <span className="tile-when">{shortDate(e.start)}{e.venue ? ` · ${e.venue}` : ""}</span>
              </span>
            </a>
          ))}
        </div>
      </section>
    ) : null}
    <div className="results-head">
      <h2 id="headline" aria-live="polite">{events.length} upcoming Turkish events in London</h2>
      <p id="subline"></p>
    </div>
    <section id="listView"><EventList events={events} today={today} /></section>
    <section id="calView" hidden>
      <div className="cal-head">
        <h2 id="monthLabel"></h2>
        <div className="cal-nav">
          <button className="icon-btn" id="prevMonth" aria-label="Previous month"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="m15 6-6 6 6 6" /></svg></button>
          <button className="text-btn" id="todayBtn">Today</button>
          <button className="icon-btn" id="nextMonth" aria-label="Next month"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="m9 6 6 6-6 6" /></svg></button>
        </div>
      </div>
      <div className="cal-grid" id="calGrid"></div>
      <div id="dayList" className="day-list"></div>
    </section>
    <section id="mapView" hidden>
      <p id="mapNote" className="map-note"></p>
      <div id="map" role="region" aria-label="Map of events"></div>
    </section>
    <section className="event-section home-browse" aria-labelledby="browseTitle">
      <h2 id="browseTitle">Browse Turkish events in London</h2>
      <BrowseLinks {...browse} />
    </section>
    <SupportCard />
    <IgCard />
  </main>

      <SiteFooter active="events">
        Listings are gathered automatically from public event pages and refreshed every morning. Dates, times, prices and availability can change or contain errors. Click an event title or <strong>View</strong> for its details page, then use <strong>Tickets and booking</strong> to check the organiser&apos;s page before you go or buy tickets.
      </SiteFooter>

      <LegacyScripts src={["/js/icons.js", "/js/pins.js", "/js/app.js"]} />
    </>
  );
}
