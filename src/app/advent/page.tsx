import type { Metadata } from "next";
import { OG_BASE } from "@/lib/site";
import { DataBlob, SiteNav, Styles } from "@/components/chrome";
import { LegacyScripts } from "@/components/legacy-scripts";
import { getFeed, getRestaurants } from "@/lib/data";

export const revalidate = 900; // seconds

export const metadata: Metadata = {
  title: { absolute: "Turkish London Advent Calendar" },
  description: "Open a door every day in December to find a Turkish restaurant in London to try, plus the Turkish events on that day.",
  alternates: { canonical: "/advent" },
  // Hidden: kept online for anyone with the link, but out of search engines and the site's menus.
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  openGraph: {
      ...OG_BASE,
    url: "/advent",
    title: "Turkish London Advent Calendar",
    description: "Open a door every day in December to find a Turkish restaurant in London to try, plus the Turkish events on that day.",
  },
};

export default async function AdventPage() {
  const [feed, restaurants] = await Promise.all([getFeed(), getRestaurants()]);
  return (
    <>
      <Styles sheets={["/style.css", "/nav.css", "/advent.css"]} />
      {/* The calendar's night sky is styled on <body>; set it before first paint. */}
      <script dangerouslySetInnerHTML={{ __html: "document.body.classList.add('advent-body')" }} />
      <a className="skip" href="#calendar">Skip to the calendar</a>
      <SiteNav active={null} />
  <div className="snow" id="snow" aria-hidden="true"></div>

  <header className="adv-head wrap">
    <p className="adv-home"><a href="/">Turkish Events UK</a></p>
    <h1 className="adv-title">
      <span className="adv-kicker">Aralık 2026 · December</span>
      The Turkish London<br />Advent Calendar
    </h1>
    <p className="adv-lede">One door a day, one Turkish restaurant behind it. Your calendar is shuffled just for you, so your neighbour's door 7 hides something different. Doors you open stay open on this device.</p>
    <button type="button" className="nazar" id="nazar" aria-label="Nazar boncuğu, the evil eye bead">
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="30" fill="#1F4FD8" />
        <circle cx="32" cy="32" r="21" fill="#F6F3EA" />
        <circle cx="32" cy="32" r="13" fill="#4FB8E8" />
        <circle className="pupil" cx="32" cy="32" r="7" fill="#0B1440" />
        <circle cx="27" cy="26" r="2.6" fill="#fff" opacity=".9" />
        <path className="lid" d="M2 32h60" stroke="#1F4FD8" strokeWidth="0" strokeLinecap="round" />
      </svg>
    </button>
  </header>

  <main className="wrap">
    <div className="progress" aria-live="polite">
      <div className="progress-bar"><span id="progressFill"></span></div>
      <p id="progressText">0 of 24 doors open</p>
    </div>

    <section className="board" aria-label="Advent calendar doors">
      <div className="board-frame">
        <div className="calendar" id="calendar"></div>
      </div>
      <div className="cat" id="cat" aria-hidden="true">
        <svg viewBox="0 0 80 60"><g fill="#E9A24A" stroke="#7A4A16" strokeWidth="2" strokeLinejoin="round"><path d="M14 58V28l-6-16 14 9h20l14-9-6 16v30z" /><path d="M58 50c10 0 16-6 16-14" fill="none" strokeWidth="5" stroke="#E9A24A" /></g><g fill="#0B1440"><ellipse className="cat-eye" cx="27" cy="34" rx="3" ry="4" /><ellipse className="cat-eye" cx="43" cy="34" rx="3" ry="4" /></g><path d="M33 41l2 2 2-2" fill="none" stroke="#7A4A16" strokeWidth="2" strokeLinecap="round" /><path d="M24 44h-12M24 46l-11 4M46 44h12M46 46l11 4" stroke="#7A4A16" strokeWidth="1.2" /></svg>
      </div>
    </section>

    <p className="eggs" id="eggs" title="Psst. There are secrets on this page.">🥚 Easter eggs found: <b id="eggCount">0</b> / 7</p>
  </main>

  <dialog className="reveal" id="reveal" aria-labelledby="revealName">
    <form method="dialog" className="reveal-close-form"><button className="reveal-close" aria-label="Close">×</button></form>
    <div className="reveal-art" id="revealArt" aria-hidden="true"></div>
    <p className="reveal-day" id="revealDay"></p>
    <h2 id="revealName"></h2>
    <p className="reveal-meta" id="revealMeta"></p>
    <p className="reveal-note" id="revealNote"></p>
    <p className="reveal-address" id="revealAddress"></p>
    <div className="reveal-actions" id="revealActions"></div>
    <div className="reveal-events" id="revealEvents"></div>
  </dialog>

  <div className="toast" id="toast" role="status" aria-live="polite"></div>
  <div className="rain" id="rain" aria-hidden="true"></div>

  <footer className="site-foot adv-foot">
    <div className="site-foot-in">
      <p>Restaurants come from well-known London food guides; check opening hours before you visit. Events are gathered from public event pages, so check the organiser's page before you go.</p>
      <p className="foot-links"><button type="button" className="linkish" id="resetBtn">Close all my doors</button></p>
      <nav className="foot-nav" aria-label="Footer menu"><div><h2>Find things to do</h2><ul><li><a href="/">All events</a></li><li><a href="/explore">See on Map</a></li><li><a href="/restaurants">Restaurants</a></li></ul></div><div><h2>This site</h2><ul><li><a href="/about">About and how to use it</a></li><li><a href="https://ko-fi.com/kipergil" target="_blank" rel="noopener">Support on Ko-fi</a></li><li><a href="https://www.instagram.com/turkish.events.uk/" target="_blank" rel="noopener">Instagram @turkish.events.uk</a></li></ul></div></nav>
      <p className="site-foot-base"><img className="site-foot-logo" src="/favicon.svg" alt="" width="28" height="28" /><span><strong>Turkish Events UK</strong> · Turkish events and food in London, refreshed every morning.</span></p>
    </div>
  </footer>

      <DataBlob data={{ events: feed, restaurants }} />
      <LegacyScripts src={["/js/advent.js"]} />
    </>
  );
}
