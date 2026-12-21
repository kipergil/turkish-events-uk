import type { Metadata } from "next";
import { BrowseLinks, HubPage, LinkPills } from "@/components/hub";
import { getBrowseData, monthName } from "@/lib/hubs";
import { OG_BASE } from "@/lib/site";

export const revalidate = 900;

const title = "Past Turkish events in London";
const description = "Every Turkish event we've listed in London, month by month: concerts, talks, exhibitions, parties and community events that have taken place.";

export const metadata: Metadata = {
  title, description, alternates: { canonical: "/archive" }, openGraph: { ...OG_BASE, url: "/archive", title, description },
};

export default async function Archive() {
  const data = await getBrowseData();
  const counts = new Map<string, number>();
  for (const e of data.past) counts.set(e.start.slice(0, 7), (counts.get(e.start.slice(0, 7)) ?? 0) + 1);
  return (
    <HubPage
      path="/archive"
      crumbs={[{ name: "Events", path: "/events" }, { name: "Past events", path: "/archive" }]}
      title={title}
      intro={`${data.past.length} past events, kept for reference. Pick a month, or see what's coming up next.`}
      upcoming={[]}
      today={data.today}
      filters={data.months.map((m) => ({ label: monthName(m), href: `/archive/${m}`, count: counts.get(m) }))}
      past={data.past.slice(0, 20)}
      pastTitle="Most recent"
      related={<><LinkPills label="Upcoming" links={[{ label: "See what's on now", href: "/" }]} /><BrowseLinks {...data} /></>}
    />
  );
}
