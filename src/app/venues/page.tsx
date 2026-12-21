import type { Metadata } from "next";
import { HubPage, LinkPills } from "@/components/hub";
import { todayLondon } from "@/lib/data";
import { getVenues } from "@/lib/places";
import { OG_BASE } from "@/lib/site";

export const revalidate = 900;
const title = "Venues for Turkish events in London";
const description = "The London venues that host Turkish concerts, talks, exhibitions, parties and community events, with what's on at each.";
export const metadata: Metadata = { title, description, alternates: { canonical: "/venues" }, openGraph: { ...OG_BASE, url: "/venues", title, description } };

export default async function Venues() {
  const venues = await getVenues();
  return (
    <HubPage
      path="/venues"
      crumbs={[{ name: "Events", path: "/events" }, { name: "Venues", path: "/venues" }]}
      title={title}
      intro={`${venues.length} venues that have hosted at least two Turkish events we've listed. For places to eat, see the restaurants page.`}
      upcoming={[]}
      today={todayLondon()}
      filters={[{ label: "Turkish restaurants", href: "/restaurants" }]}
      related={<LinkPills label="Venues" links={venues.map((v) => ({ label: v.name, href: `/venues/${v.slug}`, count: v.upcoming.length || undefined }))} />}
    />
  );
}
