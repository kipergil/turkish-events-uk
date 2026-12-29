import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { claimPath } from "@/lib/ownership";
import { ExtIcon, JsonLd, PinIcon, SiteFooter, SiteNav, Styles } from "@/components/chrome";
import { catStyle, eventHref } from "@/components/event-list";
import { Crumbs } from "@/components/hub";
import { getRestaurants, getUpcomingEvents, todayLondon } from "@/lib/data";
import { getRestaurantSlots } from "@/lib/sponsors";
import { eventsNear, getRestaurantById, restaurantHref, restaurantsNear } from "@/lib/places";
import { breadcrumbJsonLd, clip, shortDate } from "@/lib/seo";
import { abs, OG_BASE } from "@/lib/site";

export const revalidate = 900;
export const dynamicParams = true; // lets on-demand revalidation (owner edits) rebuild the page; unknown ids still 404
export async function generateStaticParams() {
  return (await getRestaurants()).map((r) => ({ id: r.id }));
}

type Props = { params: Promise<{ id: string }> };

const where = (r: { area: string; borough: string }) => [r.area, r.borough && r.borough !== r.area ? r.borough : ""].filter(Boolean).join(", ");
const distLabel = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);
const domain = (u: string) => {
  try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; }
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await getRestaurantById((await params).id);
  if (!r) return {};
  const title = `${r.name}, Turkish restaurant in ${r.area || "London"}`;
  const description = clip(`${r.name}: ${r.style ? `${r.style.toLowerCase()}, ` : ""}${r.address}. ${r.note ?? ""} Plus Turkish events nearby.`);
  const path = restaurantHref(r);
  return { title, description, alternates: { canonical: path }, openGraph: { ...OG_BASE, url: path, title, description } };
}

export default async function RestaurantPage({ params }: Props) {
  const r = await getRestaurantById((await params).id);
  if (!r) notFound();
  const [all, upcoming, slots] = await Promise.all([getRestaurants(), getUpcomingEvents(), getRestaurantSlots(todayLondon())]);
  const slot = slots.get(r.id);
  const near = restaurantsNear(r.lat, r.lng, all, 2500, 6);
  const events = eventsNear(r.lat, r.lng, upcoming, 2500, 6);
  const path = restaurantHref(r);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    "@id": `${abs(path)}#restaurant`,
    name: r.name,
    url: abs(path),
    servesCuisine: "Turkish",
    ...(r.note ? { description: r.note } : {}),
    address: {
      "@type": "PostalAddress",
      streetAddress: r.address.replace(r.postcode, "").replace(/,?\s*London\s*$/i, "").replace(/[,\s]+$/, ""),
      addressLocality: "London",
      ...(r.postcode ? { postalCode: r.postcode } : {}),
      addressCountry: "GB",
    },
    ...(r.lat != null && r.lng != null ? { geo: { "@type": "GeoCoordinates", latitude: r.lat, longitude: r.lng } } : {}),
    ...(r.price ? { priceRange: r.price } : {}),
    ...(r.phone ? { telephone: r.phone } : {}),
    ...(r.google_maps_url ? { hasMap: r.google_maps_url } : {}),
    ...(r.website ? { sameAs: [r.website] } : {}),
  };
  return (
    <>
      <JsonLd data={[jsonLd, breadcrumbJsonLd([{ name: "Restaurants", path: "/restaurants" }, { name: r.name, path }])]} />
      <Styles />
      <a className="skip" href="#content">Skip to content</a>
      <SiteNav active="restaurants" />
      <header className="masthead masthead-slim hub-head">
        <div className="lattice" aria-hidden="true" />
        <div className="wrap masthead-inner">
          <Crumbs items={[{ name: "Restaurants", path: "/restaurants" }, { name: r.name, path }]} />
          <h1>{r.name}</h1>
          <p className="lede">Turkish restaurant in {where(r) || "London"}{r.style ? ` · ${r.style}` : ""}{r.price ? ` · ${r.price}` : ""}</p>
        </div>
      </header>
      <main className="wrap hub place" id="content" tabIndex={-1}>
        <div className="place-grid">
          <div>
            {slot && (slot.offer || slot.code) ? (
              <div className="promo" data-sponsor="restaurant" data-sponsor-id={r.id}>
                <p className="promo-head"><span className="sp-tag"><span aria-hidden="true">★</span>Sponsored</span> Reader offer{slot.offer ? `: ${slot.offer}` : ""}</p>
                {slot.code ? <p className="promo-code"><code>{slot.code}</code></p> : null}
                {slot.until ? <p className="promo-until">Until {shortDate(slot.until)}.</p> : null}
              </div>
            ) : null}
            {r.note ? <p className="place-note">{r.note}</p> : null}
            {r.accolades.length ? <ul className="hub-pills" aria-label="Recognition">{r.accolades.map((a) => <li key={a}><span className="pill-static">{a}</span></li>)}</ul> : null}
            <dl className="event-facts place-facts">
              <div><dt>Address</dt><dd>{r.address}</dd></div>
              {r.phone ? <div><dt>Phone</dt><dd><a href={`tel:${r.phone.replace(/\s+/g, "")}`}>{r.phone}</a></dd></div> : null}
              {r.style ? <div><dt>Style</dt><dd>{r.style}</dd></div> : null}
              {r.price ? <div><dt>Price</dt><dd>{r.price}</dd></div> : null}
              {r.established ? <div><dt>Since</dt><dd>{r.established}</dd></div> : null}
              {r.group ? <div><dt>Group</dt><dd>{r.group}</dd></div> : null}
              {r.google_rating != null ? <div><dt>Google</dt><dd>{r.google_rating} stars{r.google_reviews ? ` from ${r.google_reviews.toLocaleString("en-GB")} reviews` : ""}{r.last_verified ? `, checked ${shortDate(r.last_verified)}` : ""}</dd></div> : null}
            </dl>
            <div className="ev-actions event-actions">
              {r.google_maps_url ? <a className="act" href={r.google_maps_url} target="_blank" rel="noopener"><PinIcon /><span className="long">Directions</span><span className="short" aria-hidden="true">Map</span></a> : null}
              {r.website ? <a className="act" href={r.website} target="_blank" rel="noopener"><ExtIcon /><span className="long">{domain(r.website)}</span><span className="short" aria-hidden="true">Website</span></a> : null}
            </div>
            <p className="event-check">Opening hours and menus change; check with the restaurant before you go.</p>
          </div>
        </div>

        {events.length ? (
          <section className="event-section" aria-labelledby="evNear">
            <h2 id="evNear">Turkish events nearby</h2>
            <ul className="more-list">
              {events.map((e) => (
                <li style={catStyle(e.category)} key={e.id}>
                  <a href={eventHref(e)}>{e.title}</a>
                  <span>{e.category} · {shortDate(e.start)}{e.venue ? `, ${e.venue}` : ""}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {near.length ? (
          <section className="event-section" aria-labelledby="restNear">
            <h2 id="restNear">More Turkish restaurants nearby</h2>
            <ul className="more-list">
              {near.map((x) => (
                <li key={x.id} style={{ "--c": "var(--c-food)" } as React.CSSProperties}>
                  <a href={restaurantHref(x)}>{x.name}</a>
                  <span>{x.area}, {distLabel(x.m)}{x.style ? ` · ${x.style}` : ""}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <p className="back"><a href="/restaurants">All Turkish restaurants in London</a></p>
        <aside className="claim-cta" aria-label="For the owner">
          <p><strong>Is this your restaurant?</strong> Claim it to keep its description, website and phone number right. We check every claim by hand.</p>
          <a className="act" href={claimPath("restaurant", r.id)} rel="nofollow">Claim this listing</a>
        </aside>
      </main>
      <SiteFooter active="restaurants">
        Restaurants are picked from London food guides and checked against Google Maps. Opening hours, prices and ratings change, so check before you go.
      </SiteFooter>
    </>
  );
}
