import { INSTAGRAM_URL, KOFI_URL, SITE_NAME, SITE_TAGLINE, safeJson } from "@/lib/site";
import { T, type Lang } from "@/lib/i18n";

export type NavKey = "events" | "explore" | "restaurants" | "advent" | "about" | null;

const cur = (on: boolean) => (on ? ({ "aria-current": "page" } as const) : {});

export const CupIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Z" />
      <path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16" />
      <path d="M8 3.5c-.6.8-.6 1.7 0 2.5M12 3.5c-.6.8-.6 1.7 0 2.5" />
    </g>
  </svg>
);

export const IgIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17.5 6.5h.01" />
    </g>
  </svg>
);

export const ExtIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
    </g>
  </svg>
);

export const PinIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 21s-6.5-6.2-6.5-11.3a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21Z" />
      <circle cx="12" cy="9.7" r="2.3" />
    </g>
  </svg>
);

export const CalIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4M12 13v5M9.5 15.5h5" />
    </g>
  </svg>
);

export const LinkIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </g>
  </svg>
);

export const MapIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Z" />
      <path d="M9 4v14M15 6v14" />
    </g>
  </svg>
);

export const BackIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export function SiteNav({ active, lang = "en" }: { active: NavKey; lang?: Lang }) {
  const t = T[lang];
  return (
    <nav className="site-nav" aria-label={t.mainMenu}>
      <div className="site-nav-in">
        <a className="site-brand" href={lang === "tr" ? "/tr" : "/"}>
          <img className="site-logo" src="/favicon.svg" alt="" width="32" height="32" />
          {SITE_NAME}
        </a>
        <ul className="site-links">
          <li><a href={lang === "tr" ? "/tr" : "/"} {...cur(active === "events")}>{t.events}</a></li>
          <li><a href="/explore" {...cur(active === "explore")}>{t.map}</a></li>
          <li><a href="/restaurants" {...cur(active === "restaurants")}>{t.venues}</a></li>
          <li><a href="/advent" {...cur(active === "advent")}>{t.advent}<span className="nl-long">{t.adventLong}</span></a></li>
          <li><a href="/about" {...cur(active === "about")}>{t.about}</a></li>
        </ul>
        <a className="site-kofi" href={KOFI_URL} target="_blank" rel="noopener">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Z" />
              <path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16" />
            </g>
          </svg>
          {t.support}
        </a>
      </div>
    </nav>
  );
}

const tabIcon = (d: string) => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

/** Phones only: the four main places one thumb away (style.css hides it on wider screens). */
export function TabBar({ active, lang = "en" }: { active: NavKey | "weekend"; lang?: Lang }) {
  const t = T[lang];
  const tr = lang === "tr";
  const tabs = [
    { key: "events", href: tr ? "/tr" : "/", label: t.events, d: "M4 6h16M4 12h16M4 18h10" },
    { key: "weekend", href: tr ? "/tr/ne-zaman/bu-hafta-sonu" : "/whats-on/this-weekend", label: t.weekend, d: "M4 7.5h16v12H4zM4 11h16M8.5 4.5v4M15.5 4.5v4" },
    { key: "explore", href: "/explore", label: t.mapShort, d: "M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Zm0 0v14m6-12v14" },
    { key: "restaurants", href: "/restaurants", label: t.venues, d: "M7 3v8m-2.5-8v5a2.5 2.5 0 0 0 5 0V3M7 11v10M17 3c-1.7 0-3 2-3 5s1.3 4 3 4v9" },
  ];
  return (
    <nav className="tabbar" aria-label={t.quickMenu}>
      {tabs.map((t) => (
        <a key={t.key} href={t.href} {...cur(active === t.key)}>{tabIcon(t.d)}{t.label}</a>
      ))}
    </nav>
  );
}

export function SiteFooter({ active, children, lang = "en" }: { active: NavKey; children: React.ReactNode; lang?: Lang }) {
  const tr = lang === "tr";
  return (
    <>
    <footer className="site-foot">
      <div className="site-foot-in">
        <p>{children}</p>
        <nav className="foot-nav" aria-label={tr ? "Alt menü" : "Footer menu"}>
          <div>
            <h2>{tr ? "Yapacak bir şey bul" : "Find things to do"}</h2>
            <ul>
              <li><a href={tr ? "/tr" : "/"} {...cur(active === "events")}>{tr ? "Tüm etkinlikler" : "All events"}</a></li>
              <li><a href="/explore" {...cur(active === "explore")}>{tr ? "Haritada gör" : "See on Map"}</a></li>
              <li><a href="/restaurants" {...cur(active === "restaurants")}>{tr ? "Restoranlar ve mekanlar" : "Venues"}</a></li>
              <li><a href="/advent" {...cur(active === "advent")}>{tr ? "Advent takvimi" : "Advent calendar"}</a></li>
            </ul>
          </div>
          <div>
            <h2>{tr ? "Göz at" : "Browse"}</h2>
            <ul>
              <li><a href={tr ? "/tr/ne-zaman/bu-hafta-sonu" : "/whats-on/this-weekend"}>{tr ? "Bu hafta sonu" : "This weekend"}</a></li>
              <li><a href={tr ? "/tr/kategori/muzik" : "/category/music"}>{tr ? "Konserler" : "Concerts"}</a></li>
              <li><a href={tr ? "/tr/londra/kuzey" : "/london/north"}>{tr ? "Kuzey Londra" : "North London"}</a></li>
              <li><a href="/events">{tr ? "Türe ve bölgeye göre (İngilizce)" : "By type and area"}</a></li>
              <li><a href="/venues">{tr ? "Etkinlik mekanları" : "Event venues"}</a></li>
              <li><a href="/archive">{tr ? "Geçmiş etkinlikler" : "Past events"}</a></li>
              <li><a href={tr ? "/" : "/tr"} hrefLang={tr ? "en-GB" : "tr"} lang={tr ? "en" : "tr"}>{tr ? "In English" : "Türkçe"}</a></li>
            </ul>
          </div>
          <div>
            <h2>{tr ? "Bu site" : "This site"}</h2>
            <ul>
              <li><a href="/about" {...cur(active === "about")}>{tr ? "Hakkında (İngilizce)" : "About and how to use it"}</a></li>
              <li><a href="/advertise">{tr ? "Reklam ve sponsorluk" : "Advertise and sponsor"}</a></li>
              <li><a href={KOFI_URL} target="_blank" rel="noopener">{tr ? "Ko-fi'de destek ol" : "Support on Ko-fi"}</a></li>
              <li><a href={INSTAGRAM_URL} target="_blank" rel="noopener">Instagram @turkish.events.uk</a></li>
            </ul>
          </div>
        </nav>
        <p className="site-foot-base">
          <img className="site-foot-logo" src="/favicon.svg" alt="" width="28" height="28" />
          <span><strong>{SITE_NAME}</strong> · {SITE_TAGLINE}</span>
        </p>
      </div>
    </footer>
    <TabBar active={active} lang={lang} />
    </>
  );
}

export function SupportCard({ title, id = "supportCard", children, lang = "en" }: { title?: string; id?: string; children?: React.ReactNode; lang?: Lang }) {
  const tr = lang === "tr";
  title ??= tr ? "Beğendiniz mi? Ücretsiz kalmasına yardım edin" : "Enjoying the feed? Help keep it free";
  return (
    <aside className="support-card" id={id} aria-labelledby="supportTitle">
      <div className="lattice" aria-hidden="true" />
      <span className="support-icon" aria-hidden="true"><CupIcon /></span>
      <div className="support-text">
        <h2 id="supportTitle">{title}</h2>
        {children ?? (
          tr ? (
            <p>Bu site her sabah sizin yerinize onlarca etkinlik sayfasını tarar. Ücretsizdir, reklam yoktur ve tek bir kişi tarafından boş zamanlarında yürütülür. Ko&#8209;fi&apos;de bir kahve, sitenin devam etmesine yardım eder.</p>
          ) : (
          <p>Every morning this site checks dozens of event pages so you don&apos;t have to. It&apos;s free, has no ads and is run by one person in spare time. A coffee on Ko&#8209;fi keeps it going and helps me build more tools like it.</p>
          )
        )}
        <p className="support-small">{tr ? "Tek seferlik ya da aylık, her miktar yardımcı olur. Teşekkürler!" : "One-off or monthly, any amount helps. Thank you!"}</p>
      </div>
      <a className="support-cta" href={KOFI_URL} target="_blank" rel="noopener"><CupIcon />{tr ? "Bir kahve ısmarla" : "Buy me a coffee"}</a>
    </aside>
  );
}

export function IgCard() {
  return (
    <aside className="ig-card" aria-labelledby="igTitle">
      <span className="ig-icon" aria-hidden="true"><IgIcon /></span>
      <div className="ig-text">
        <h2 id="igTitle">Follow us on Instagram</h2>
        <p>
          <a className="ig-handle" href={INSTAGRAM_URL} target="_blank" rel="noopener">@turkish.events.uk</a> · Turkish events in London, right in your feed.
        </p>
      </div>
      <a className="ig-cta" href={INSTAGRAM_URL} target="_blank" rel="noopener" aria-label="Follow @turkish.events.uk on Instagram"><IgIcon />Follow</a>
    </aside>
  );
}

export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJson(data) }} />;
}

/** Data for the browser scripts, as inert JSON (read by LegacyScripts before they load). */
export function DataBlob({ data }: { data: unknown }) {
  return <script id="teu-data" type="application/json" dangerouslySetInnerHTML={{ __html: safeJson(data) }} />;
}

export const LEAFLET = [
  "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js",
];
export const LEAFLET_CSS = [
  "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css",
  "https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.min.css",
];
export const LEAFLET_CLUSTER = "https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.min.js";

/** Page stylesheets, in the same order the old pages loaded them. React puts them in <head>. */
export function Styles({ sheets = ["/style.css", "/nav.css"] }: { sheets?: string[] }) {
  return (
    <>
      {sheets.map((href) => (
        <link key={href} rel="stylesheet" href={href} precedence="default" />
      ))}
    </>
  );
}
