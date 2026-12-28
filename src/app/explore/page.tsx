import type { Metadata } from "next";
import { OG_BASE } from "@/lib/site";
import { Styles, DataBlob, LEAFLET, LEAFLET_CLUSTER, LEAFLET_CSS, SiteFooter, SiteNav } from "@/components/chrome";
import { LegacyScripts } from "@/components/legacy-scripts";
import { getFeed, getRestaurants } from "@/lib/data";

export const revalidate = 900; // seconds

export const metadata: Metadata = {
  title: "See on Map",
  description: "Upcoming Turkish events and well-known Turkish restaurants in London on one map.",
  alternates: { canonical: "/explore" },
  openGraph: { ...OG_BASE, url: "/explore", title: "See on Map: Turkish Events UK", description: "Upcoming Turkish events and well-known Turkish restaurants in London on one map." },
};

export default async function ExplorePage() {
  const [feed, restaurants] = await Promise.all([getFeed(), getRestaurants()]);
  return (
    <>
      <Styles sheets={["/style.css", "/nav.css", ...LEAFLET_CSS]} />
      <a className="skip" href="#bigMap">Skip to the map</a>
      <SiteNav active="explore" />
  <header className="masthead masthead-slim explore-head">
    <div className="lattice" aria-hidden="true"></div>
    <div className="wrap masthead-inner">
      <p className="masthead-title"><a className="home-link" href="/">Turkish Events UK</a></p>
      <h1 className="lede">Turkish London on one map: every upcoming event and the Turkish restaurants we recommend.</h1>
    </div>
  </header>

  <main className="explore" id="content">
    <div id="bigMap" className="big-map" role="region" aria-label="Map of Turkish events and restaurants in London" tabIndex={-1}></div>

    <section className="map-panel" aria-label="What to show on the map">
      <div className="map-panel-row">
        <label className="layer-toggle"><input type="checkbox" id="showEvents" defaultChecked /><span className="layer-key key-event" aria-hidden="true"></span><span>Events <b id="nEvents">0</b></span></label>
        <label className="layer-toggle"><input type="checkbox" id="showRest" defaultChecked /><span className="layer-key key-rest" aria-hidden="true"></span><span>Restaurants <b id="nRest">0</b></span></label>
      </div>
      <label className="map-when"><span>Events</span>
        <select id="when">
          <option value="any">Any time</option>
          <option value="today">Today</option>
          <option value="weekend">This weekend</option>
          <option value="week">This week</option>
          <option value="month">Next 30 days</option>
        </select>
      </label>
      <p className="map-panel-note" id="panelNote" aria-live="polite"></p>
      <a className="map-panel-back" href="/">Back to the list</a>
    </section>
  </main>

      <SiteFooter active="explore">
        Events are gathered automatically from public event pages and refreshed every morning, so always check the organiser&apos;s page before you go. Restaurants come from well-known London food guides; check opening hours before you visit.
      </SiteFooter>
      <DataBlob data={{ events: feed, restaurants }} />
      <LegacyScripts src={[...LEAFLET, LEAFLET_CLUSTER, "/js/locate.js", "/js/pins.js", "/js/explore.js"]} />
    </>
  );
}
