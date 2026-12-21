import type { Metadata } from "next";
import { BrowseLinks, HubPage } from "@/components/hub";
import { getBrowseData } from "@/lib/hubs";
import { OG_BASE } from "@/lib/site";

export const revalidate = 900;

const title = "Turkish events in London by date, type and area";
const description = "Browse every upcoming Turkish event in London by date, type of event and part of London, or look back at past events. Refreshed every morning.";

export const metadata: Metadata = {
  title, description, alternates: { canonical: "/events" }, openGraph: { ...OG_BASE, url: "/events", title, description },
};

export default async function EventsIndex() {
  const data = await getBrowseData();
  return (
    <HubPage
      path="/events"
      crumbs={[{ name: "Events", path: "/events" }]}
      title={title}
      intro="Pick a weekend, a type of event or a part of London. Every page here is refreshed every morning."
      upcoming={[]}
      today={data.today}
      related={<BrowseLinks {...data} />}
    />
  );
}
