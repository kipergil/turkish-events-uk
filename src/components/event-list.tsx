import type { SiteEvent } from "@/lib/data";
import { shortDate, spanDays } from "@/lib/seo";

/** Category -> CSS colour variable, as in the browser scripts. */
const CAT_VAR: Record<string, string> = {
  Music: "music", Party: "party", Talk: "talk", Workshop: "workshop", Exhibition: "exhibition", Film: "film",
  Business: "business", Festival: "festival", Community: "community", "Food & drink": "food",
  "Theatre & comedy": "comedy", "Faith & spiritual": "faith", "Official & embassy": "official", Sport: "sport", Tour: "tour",
  Culture: "culture",
};
export const catStyle = (cat: string) => ({ "--c": `var(--c-${CAT_VAR[cat] ?? "culture"})` }) as React.CSSProperties;

const parse = (s: string) => new Date(`${s}T12:00:00Z`);
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" });
const fmtLong = fmt({ weekday: "long", day: "numeric", month: "long" });
const fmtWeekday = fmt({ weekday: "short" });
const fmtMonth = fmt({ month: "short" });

export const eventHref = (e: Pick<SiteEvent, "slug">) => `/events/${e.slug}`;

function Media({ e, cls }: { e: SiteEvent; cls: string }) {
  return e.image ? (
    <span className={`${cls} has-img`}>
      <img className="ev-bg" src={e.image} alt="" aria-hidden="true" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
      <img className="ev-img" src={e.image} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
    </span>
  ) : (
    <span className={`${cls} ph`} style={catStyle(e.category)} />
  );
}

function Row({ e }: { e: SiteEvent }) {
  const long = spanDays(e) >= 2;
  const where = e.online ? "Online event" : [e.venue, e.area].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(", ");
  return (
    <article className="row" style={catStyle(e.category)}>
      <a className="row-media-link" href={eventHref(e)} tabIndex={-1} aria-hidden="true"><Media e={e} cls="row-media" /></a>
      <div className="time">
        {long ? <><b>Until</b><span>{shortDate(e.end)}</span></> : <b>{e.time || "All day"}</b>}
        <span className="ev-tag cat"><span className="dot" aria-hidden="true" />{e.category}</span>
      </div>
      <div className="ev-main">
        <h3 className="ev-title"><a href={eventHref(e)}>{e.title}</a></h3>
        {where ? <div className="ev-where">{where}</div> : null}
        {e.summary ? <p className="ev-sum">{e.summary}</p> : null}
      </div>
    </article>
  );
}

/**
 * The upcoming events as plain HTML, grouped by day, exactly where the interactive list renders.
 * Search engines and visitors without JavaScript get every event and a link to its page; app.js
 * replaces it with the filterable list once it loads.
 */
export function EventList({ events, today }: { events: SiteEvent[]; today: string }) {
  if (!events.length) {
    return <div className="empty"><strong>No upcoming events right now</strong>New events are added every morning.</div>;
  }
  const ongoing = events.filter((e) => spanDays(e) >= 2 && e.start <= today);
  const rest = events.filter((e) => !ongoing.includes(e));
  const groups = new Map<string, SiteEvent[]>();
  for (const e of rest) groups.set(e.start, [...(groups.get(e.start) ?? []), e]);
  return (
    <>
      {[...groups].map(([d, evs]) => (
        <section className="day" aria-label={fmtLong.format(parse(d))} key={d}>
          <div className="date">
            <span className="date-num">{parse(d).getUTCDate()}</span>
            <span className="date-day">{fmtWeekday.format(parse(d))}</span>
            <span className="date-month">{fmtMonth.format(parse(d))}</span>
          </div>
          <div className="sheet">{evs.map((e) => <Row e={e} key={e.id} />)}</div>
        </section>
      ))}
      {ongoing.length ? (
        <section className="strip" aria-labelledby="strip-title">
          <div className="strip-head">
            <h2 className="section-title" id="strip-title">On now</h2>
            <p className="section-note">Already open or bookable any day, so you can go whenever suits you</p>
          </div>
          <div className="tiles">
            {ongoing.map((e) => (
              <a className="tile" style={catStyle(e.category)} href={eventHref(e)} key={e.id}>
                <Media e={e} cls="tile-media" />
                <span className="tile-body">
                  <span className="tile-title">{e.title}</span>
                  <span className="tile-when">{e.recurring ? e.schedule || "Bookable any day" : `Until ${shortDate(e.end)}`}</span>
                </span>
              </a>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
