import type { Metadata } from "next";
import { OG_BASE } from "@/lib/site";
import { DataBlob, JsonLd, LEAFLET, LEAFLET_CLUSTER, LEAFLET_CSS, SiteFooter, SiteNav, Styles } from "@/components/chrome";
import { LegacyScripts } from "@/components/legacy-scripts";
import { type Restaurant, getRestaurants, getSettings } from "@/lib/data";
import { breadcrumbJsonLd, restaurantListJsonLd } from "@/lib/seo";

export const revalidate = 900; // seconds

export async function generateMetadata(): Promise<Metadata> {
  const list = await getRestaurants();
  const description = `${list.length} popular, well-established Turkish restaurants in London, with addresses, ratings, websites and Google Maps links.`;
  return {
    title: "Turkish Restaurants in London",
    description,
    alternates: { canonical: "/restaurants" },
    openGraph: { ...OG_BASE, url: "/restaurants", title: "Turkish Restaurants in London: Turkish Events UK", description },
  };
}

const domain = (u: string) => {
  try {
    const h = new URL(u).hostname.replace(/^www\./, "");
    return h === "instagram.com" ? "Instagram" : h;
  } catch {
    return u;
  }
};

function Row({ r }: { r: Restaurant }) {
  const dash = "—";
  return (
    <tr>
      <td className="name">
        {r.google_maps_url ? (
          <a className="name-link" href={r.google_maps_url} target="_blank" rel="noopener" title={`Open ${r.name} in Google Maps`}><strong>{r.name}</strong></a>
        ) : (
          <strong>{r.name}</strong>
        )}
        {r.group && !r.name.startsWith(r.group) ? <small>{r.group}</small> : null}
        {r.accolades.length ? <div>{r.accolades.map((a) => <span className="tag" key={a}>{a}</span>)}</div> : null}
      </td>
      <td>
        {r.area || dash}
        {r.borough && r.borough !== r.area ? <><br /><small>{r.borough}</small></> : null}
      </td>
      <td>{r.address || dash}</td>
      <td>{r.style || dash}</td>
      <td className="num">
        {r.google_rating != null ? (
          <>{r.google_rating}{r.google_reviews != null ? <> <small>({r.google_reviews.toLocaleString("en-GB")})</small></> : null}</>
        ) : dash}
      </td>
      <td>{r.website ? <a href={r.website} target="_blank" rel="noopener">{domain(r.website)}</a> : dash}</td>
      <td>{r.google_maps_url ? <a className="map" href={r.google_maps_url} target="_blank" rel="noopener">Open in Google Maps</a> : dash}</td>
    </tr>
  );
}

export default async function RestaurantsPage() {
  const [list, settings] = await Promise.all([getRestaurants(), getSettings()]);
  const sorted = [...list].sort((a, b) => (a.area || "").localeCompare(b.area || "") || a.name.localeCompare(b.name));
  const updated = (settings.restaurants_updated ?? "").slice(0, 10);
  const slim = list.map((r) => ({
    id: r.id, name: r.name, area: r.area, borough: r.borough, address: r.address, style: r.style, group: r.group,
    google_rating: r.google_rating, google_reviews: r.google_reviews, price: r.price, website: r.website,
    website_type: r.website_type, google_maps_url: r.google_maps_url, accolades: r.accolades, note: r.note, lat: r.lat, lng: r.lng,
  }));
  return (
    <>
      <Styles sheets={["/restaurants.css", "/nav.css", ...LEAFLET_CSS]} />
      <JsonLd data={[restaurantListJsonLd(sorted), breadcrumbJsonLd([{ name: "Venues", path: "/restaurants" }])]} />
      <a className="skip" href="#rows">Skip to the restaurants</a>
      <SiteNav active="restaurants" />
      <main className="wrap" id="content">
        <h1>Turkish Venues in London</h1>
        <p className="sub">{list.length} restaurants{updated ? ` · last updated ${updated}` : ""}</p>
        {settings.restaurants_criteria ? <p className="criteria">{settings.restaurants_criteria}</p> : null}
        <div className="controls">
          <input id="q" type="search" placeholder="Search name, area, address or style" aria-label="Search restaurants" />
          <select id="area" aria-label="Filter by area"><option value="">All areas</option></select>
          <div className="seg" role="tablist" aria-label="View">
            <button type="button" role="tab" id="tabTable" data-view="table" aria-selected="true" aria-controls="tableView">
              <svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16" /></g></svg>Table
            </button>
            <button type="button" role="tab" id="tabMap" data-view="map" aria-selected="false" aria-controls="mapView">
              <svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Z" /><path d="M9 4v14M15 6v14" /></g></svg>Map
            </button>
          </div>
          <span className="count" id="count" aria-live="polite"></span>
        </div>
        <div id="mapView" className="rest-map" role="tabpanel" aria-labelledby="tabMap" hidden></div>
        <div className="table-wrap" id="tableView" role="tabpanel" aria-labelledby="tabTable">
          <table>
            <thead>
              <tr>
                <th data-k="name"><button type="button">Name</button></th>
                <th data-k="area"><button type="button">Area</button></th>
                <th data-k="address"><button type="button">Address</button></th>
                <th data-k="style"><button type="button">Style</button></th>
                <th data-k="google_rating"><button type="button">Rating</button></th>
                <th data-k="website"><button type="button">Website</button></th>
                <th>Map</th>
              </tr>
            </thead>
            <tbody id="rows">{sorted.map((r) => <Row r={r} key={r.id} />)}</tbody>
          </table>
        </div>
        <p className="note">Picked from recent London food guides and checked by hand. Ratings are shown only where confirmed. Check opening hours before you go.</p>
      </main>
      <SiteFooter active="restaurants">
        Restaurants come from well-known London food guides and are checked by hand; check opening hours before you visit.
      </SiteFooter>
      <DataBlob data={{ restaurants: slim }} />
      <LegacyScripts src={[...LEAFLET, LEAFLET_CLUSTER, "/js/locate.js", "/js/restaurants.js"]} />
    </>
  );
}
