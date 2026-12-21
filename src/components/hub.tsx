import { JsonLd, SiteFooter, SiteNav, Styles, SupportCard } from "@/components/chrome";
import { EventList, catStyle, eventHref } from "@/components/event-list";
import type { SiteEvent } from "@/lib/data";
import { CATEGORIES, REGIONS, WHEN, monthName, regionOf } from "@/lib/hubs";
import { breadcrumbJsonLd, shortDate } from "@/lib/seo";
import { abs } from "@/lib/site";

export interface Crumb { name: string; path: string }
export interface HubLink { label: string; href: string; count?: number; current?: boolean }

const fmtDay = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const dayLabel = (s: string) => fmtDay.format(new Date(`${s}T12:00:00Z`));

function listJsonLd(name: string, path: string, events: SiteEvent[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    url: abs(path),
    numberOfItems: events.length,
    itemListElement: events.slice(0, 100).map((e, i) => ({ "@type": "ListItem", position: i + 1, url: abs(eventHref(e)), name: e.title })),
  };
}

export function Crumbs({ items }: { items: Crumb[] }) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <ol>
        {items.map((c, i) =>
          i === items.length - 1 ? <li aria-current="page" key={c.path}>{c.name}</li> : <li key={c.path}><a href={c.path}>{c.name}</a></li>,
        )}
      </ol>
    </nav>
  );
}

export function LinkPills({ links, label }: { links: HubLink[]; label: string }) {
  return (
    <ul className="hub-pills" aria-label={label}>
      {links.map((l) => (
        <li key={l.href}>
          <a href={l.href} {...(l.current ? { "aria-current": "page" as const } : {})} {...(l.href.startsWith("http") ? { target: "_blank", rel: "noopener" } : {})}>
            {l.label}
            {l.count != null ? <span className="hub-count">{l.count}</span> : null}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Ended events as a compact list, newest first. */
export function PastList({ events }: { events: SiteEvent[] }) {
  return (
    <ul className="more-list past-list">
      {events.map((e) => (
        <li style={catStyle(e.category)} key={e.id}>
          <a href={eventHref(e)}>{e.title}</a>
          <span>{dayLabel(e.start)}{e.venue ? `, ${e.venue}` : ""}</span>
        </li>
      ))}
    </ul>
  );
}

/** Links to every kind of landing page, with live counts; used on hubs, /events and the home page. */
export function BrowseLinks({ upcoming, today, months, windowCounts }: {
  upcoming: SiteEvent[];
  today: string;
  months: string[];
  windowCounts: Record<string, number>;
}) {
  const byCat = new Map<string, number>();
  const byRegion = new Map<string, number>();
  for (const e of upcoming) {
    byCat.set(e.category, (byCat.get(e.category) ?? 0) + 1);
    const r = regionOf(e);
    if (r) byRegion.set(r.slug, (byRegion.get(r.slug) ?? 0) + 1);
  }
  return (
    <div className="browse">
      <div>
        <h3>When</h3>
        <LinkPills label="Events by date" links={WHEN.map((w) => ({ label: w.name, href: `/whats-on/${w.slug}`, count: windowCounts[w.slug] ?? 0 }))} />
      </div>
      <div>
        <h3>Type of event</h3>
        <LinkPills
          label="Events by type"
          links={CATEGORIES.filter((c) => byCat.get(c.name)).map((c) => ({ label: c.name, href: `/category/${c.slug}`, count: byCat.get(c.name) }))}
        />
      </div>
      <div>
        <h3>Part of London</h3>
        <LinkPills label="Events by area" links={REGIONS.map((r) => ({ label: r.name, href: `/london/${r.slug}`, count: byRegion.get(r.slug) ?? 0 }))} />
      </div>
      {months.length ? (
        <div>
          <h3>Past events</h3>
          <LinkPills
            label="Past events by month"
            links={[...months.slice(0, 6).map((m) => ({ label: monthName(m), href: `/archive/${m}` })), { label: "All months", href: "/archive" }]}
          />
        </div>
      ) : null}
      <p className="sr">Updated {today}</p>
    </div>
  );
}

export function HubPage({
  path, crumbs, title, intro, upcoming, today, filters, past, pastTitle, related, emptyText,
}: {
  path: string;
  crumbs: Crumb[];
  title: string;
  intro: string;
  upcoming: SiteEvent[];
  today: string;
  filters?: HubLink[];
  past?: SiteEvent[];
  pastTitle?: string;
  related?: React.ReactNode;
  emptyText?: string;
}) {
  return (
    <>
      <JsonLd data={[breadcrumbJsonLd(crumbs), listJsonLd(title, path, upcoming.length ? upcoming : past ?? [])]} />
      <Styles />
      <a className="skip" href="#content">Skip to content</a>
      <SiteNav active="events" />
      <header className="masthead masthead-slim hub-head">
        <div className="lattice" aria-hidden="true" />
        <div className="wrap masthead-inner">
          <Crumbs items={crumbs} />
          <h1>{title}</h1>
          <p className="lede">{intro}</p>
          {filters?.length ? <LinkPills label="Narrow down" links={filters} /> : null}
        </div>
      </header>
      <main className="wrap hub" id="content" tabIndex={-1}>
        {upcoming.length ? (
          <>
            <h2 className="hub-count-line">{upcoming.length} upcoming {upcoming.length === 1 ? "event" : "events"}</h2>
            <section className="hub-list"><EventList events={upcoming} today={today} /></section>
          </>
        ) : emptyText ? (
          <div className="empty"><strong>Nothing listed right now</strong>{emptyText}</div>
        ) : null}
        {past?.length ? (
          <section className="event-section" aria-labelledby="pastTitle">
            <h2 id="pastTitle">{pastTitle ?? "Recently ended"}</h2>
            <PastList events={past} />
          </section>
        ) : null}
        {related ? <section className="event-section" aria-labelledby="relTitle"><h2 id="relTitle">Browse more</h2>{related}</section> : null}
        <SupportCard id="hubSupport" />
      </main>
      <SiteFooter active={null}>
        Listings are gathered automatically from public event pages and refreshed every morning. Dates, times, prices and availability can change, so check the organiser&apos;s page before you go or buy tickets.
      </SiteFooter>
    </>
  );
}

export { shortDate };
