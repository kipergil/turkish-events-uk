import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HubPage } from "@/components/hub";
import { getRestaurants, todayLondon } from "@/lib/data";
import { getVenues, restaurantHref, restaurantsNear } from "@/lib/places";
import { abs, OG_BASE } from "@/lib/site";
import { JsonLd } from "@/components/chrome";
import { clip } from "@/lib/seo";

export const revalidate = 900;
export const dynamicParams = true; // new venues appear as events are added
export async function generateStaticParams() {
  return (await getVenues()).map((v) => ({ slug: v.slug }));
}

type Props = { params: Promise<{ slug: string }> };
const venueBySlug = async (slug: string) => (await getVenues()).find((v) => v.slug === slug) ?? null;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const v = await venueBySlug((await params).slug);
  if (!v) return {};
  const title = `Turkish events at ${v.name}, London`;
  const description = clip(`${v.upcoming.length ? `${v.upcoming.length} upcoming and ` : ""}${v.past.length} past Turkish events at ${v.name}${v.area ? `, ${v.area}` : ""}. ${v.address}`);
  const path = `/venues/${v.slug}`;
  return { title, description, alternates: { canonical: path }, openGraph: { ...OG_BASE, url: path, title, description } };
}

export default async function VenuePage({ params }: Props) {
  const v = await venueBySlug((await params).slug);
  if (!v) notFound();
  const near = restaurantsNear(v.lat, v.lng, await getRestaurants(), 1500, 4);
  const path = `/venues/${v.slug}`;
  const place = {
    "@context": "https://schema.org",
    "@type": "Place",
    "@id": `${abs(path)}#place`,
    name: v.name,
    url: abs(path),
    ...(v.address ? { address: { "@type": "PostalAddress", streetAddress: v.address, addressLocality: v.area || "London", addressCountry: "GB" } } : {}),
    ...(v.lat != null && v.lng != null ? { geo: { "@type": "GeoCoordinates", latitude: v.lat, longitude: v.lng } } : {}),
  };
  return (
    <>
      <JsonLd data={place} />
      <HubPage
        path={path}
        crumbs={[{ name: "Events", path: "/events" }, { name: "Venues", path: "/venues" }, { name: v.name, path }]}
        title={`Turkish events at ${v.name}`}
        intro={[v.address, v.area && !v.address.includes(v.area) ? v.area : ""].filter(Boolean).join(", ") || "London"}
        upcoming={v.upcoming}
        today={todayLondon()}
        filters={[
          ...(v.lat != null && v.lng != null
            ? [{ label: "Directions", href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${v.name}, ${v.address}`)}` }]
            : []),
          ...near.map((r) => ({ label: `Eat nearby: ${r.name}`, href: restaurantHref(r) })),
        ]}
        past={v.past.slice(0, 20)}
        pastTitle={`Past events at ${v.name}`}
        emptyText={`Nothing is listed at ${v.name} right now. New events are added every morning.`}
      />
    </>
  );
}
