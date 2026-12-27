import type { SiteEvent } from "@/lib/data";
import { shortDate, spanDays } from "@/lib/seo";
import { T, catName, type Lang } from "@/lib/i18n";

/** Category -> CSS colour variable, as in the browser scripts. */
const CAT_VAR: Record<string, string> = {
  Music: "music", Party: "party", Talk: "talk", Workshop: "workshop", Exhibition: "exhibition", Film: "film",
  Business: "business", Festival: "festival", Community: "community", "Food & drink": "food",
  "Theatre & comedy": "comedy", "Faith & spiritual": "faith", "Official & embassy": "official", Sport: "sport", Tour: "tour",
  Culture: "culture",
};
export const catStyle = (cat: string) => ({ "--c": `var(--c-${CAT_VAR[cat] ?? "culture"})` }) as React.CSSProperties;

const parse = (s: string) => new Date(`${s}T12:00:00Z`);
const fmts = (locale: string) => {
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...o, timeZone: "UTC" });
  return { long: f({ weekday: "long", day: "numeric", month: "long" }), weekday: f({ weekday: "short" }), month: f({ month: "short" }), short: f({ day: "numeric", month: "short" }) };
};
const FMT = { en: fmts("en-GB"), tr: fmts("tr-TR") };
const until = (d: string, lang: Lang) => (lang === "tr" ? FMT.tr.short.format(parse(d)) : shortDate(d));

export const eventHref = (e: Pick<SiteEvent, "slug">) => `/events/${e.slug}`;

function Media({ e, cls }: { e: SiteEvent; cls: string }) {
  return e.image ? (
    <span className={`${cls} has-img`}>
      <img className="ev-img" src={e.image} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
    </span>
  ) : (
    <span className={`${cls} ph`} style={catStyle(e.category)} />
  );
}

/** "★ Sponsored" or "♥ Community pick", always visible on highlighted events. */
export function SponsorTag({ e, lang = "en" }: { e: Pick<SiteEvent, "sponsor">; lang?: Lang }) {
  if (!e.sponsor) return null;
  const t = T[lang];
  return e.sponsor.kind === "featured"
    ? <span className="sp-tag"><span aria-hidden="true">★</span>{t.sponsored}</span>
    : <span className="sp-tag cp"><span aria-hidden="true">♥</span>{t.community}</span>;
}

const spAttrs = (e: SiteEvent) =>
  e.sponsor ? { "data-sponsor": e.sponsor.kind, "data-sponsor-id": e.id } : {};

function Row({ e, lang }: { e: SiteEvent; lang: Lang }) {
  const t = T[lang];
  const long = spanDays(e) >= 2;
  const where = e.online ? t.online : [e.venue, e.area].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(", ");
  return (
    <article className={`row${e.sponsor ? (e.sponsor.kind === "featured" ? " sp" : " cp") : ""}`} style={catStyle(e.category)} {...spAttrs(e)}>
      <a className="row-media-link" href={eventHref(e)} tabIndex={-1} aria-hidden="true"><Media e={e} cls="row-media" /></a>
      <div className="time">
        {long ? <><b>{t.until}</b><span>{until(e.end, lang)}</span></> : <b>{e.time || t.allDay}</b>}
        <span className="ev-tag cat"><span className="dot" aria-hidden="true" />{catName(e.category, lang)}</span>
      </div>
      <div className="ev-main">
        <SponsorTag e={e} lang={lang} />
        <h3 className="ev-title"><a href={eventHref(e)}>{e.title}</a></h3>
        {where ? <div className="ev-where">{where}</div> : null}
        {e.sponsor?.offer || e.sponsor?.code ? (
          <p className="sp-offer"><b>{t.offer}:</b> {e.sponsor.offer}{e.sponsor.code ? <> · {t.code} <code>{e.sponsor.code}</code></> : null}</p>
        ) : null}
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
export function EventList({ events, today, lang = "en" }: { events: SiteEvent[]; today: string; lang?: Lang }) {
  const t = T[lang];
  const f = FMT[lang];
  if (!events.length) {
    return <div className="empty"><strong>{t.noEvents}</strong>{t.addedDaily}</div>;
  }
  const ongoing = events.filter((e) => spanDays(e) >= 2 && e.start <= today);
  const rest = events.filter((e) => !ongoing.includes(e));
  const groups = new Map<string, SiteEvent[]>();
  for (const e of rest) groups.set(e.start, [...(groups.get(e.start) ?? []), e]);
  return (
    <>
      {[...groups].map(([d, evs]) => (
        <section className="day" aria-label={f.long.format(parse(d))} key={d}>
          <div className="date">
            <span className="date-num">{parse(d).getUTCDate()}</span>
            <span className="date-day">{f.weekday.format(parse(d))}</span>
            <span className="date-month">{f.month.format(parse(d))}</span>
          </div>
          <div className="sheet">{evs.map((e) => <Row e={e} lang={lang} key={e.id} />)}</div>
        </section>
      ))}
      {ongoing.length ? (
        <section className="strip" aria-labelledby="strip-title">
          <div className="strip-head">
            <h2 className="section-title" id="strip-title">{t.onNow}</h2>
            <p className="section-note">{t.onNowNote}</p>
          </div>
          <div className="tiles">
            {ongoing.map((e) => (
              <a className={`tile${e.sponsor ? " sp" : ""}`} style={catStyle(e.category)} href={eventHref(e)} key={e.id} {...spAttrs(e)}>
                <Media e={e} cls="tile-media" />
                <span className="tile-body">
                  <SponsorTag e={e} lang={lang} />
                  <span className="tile-title">{e.title}</span>
                  <span className="tile-when">{e.recurring ? e.schedule || t.bookable : `${t.until} ${until(e.end, lang)}`}</span>
                </span>
              </a>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
