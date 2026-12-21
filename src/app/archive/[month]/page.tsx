import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrowseLinks, HubPage } from "@/components/hub";
import { getBrowseData, isMonth, monthName } from "@/lib/hubs";
import { OG_BASE } from "@/lib/site";

export const revalidate = 900;
export const dynamicParams = true;
export async function generateStaticParams() {
  const { months } = await getBrowseData();
  return months.map((month) => ({ month }));
}

type Props = { params: Promise<{ month: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const month = (await params).month;
  if (!isMonth(month)) return {};
  const { past } = await getBrowseData();
  const n = past.filter((e) => e.start.startsWith(month)).length;
  const title = `Turkish events in London, ${monthName(month)}`;
  const description = `${n} Turkish ${n === 1 ? "event" : "events"} in London in ${monthName(month)} that have ended or are no longer listed: concerts, talks, exhibitions, parties and more.`;
  const path = `/archive/${month}`;
  return { title, description, alternates: { canonical: path }, openGraph: { ...OG_BASE, url: path, title, description } };
}

export default async function MonthArchive({ params }: Props) {
  const month = (await params).month;
  if (!isMonth(month)) notFound();
  const data = await getBrowseData();
  const past = data.past.filter((e) => e.start.startsWith(month)).reverse();
  if (!past.length) notFound();
  const i = data.months.indexOf(month);
  const newer = i > 0 ? data.months[i - 1] : undefined;
  const older = i >= 0 ? data.months[i + 1] : undefined;
  const path = `/archive/${month}`;
  return (
    <HubPage
      path={path}
      crumbs={[{ name: "Events", path: "/events" }, { name: "Past events", path: "/archive" }, { name: monthName(month), path }]}
      title={`Turkish events in London, ${monthName(month)}`}
      intro={`${past.length} Turkish ${past.length === 1 ? "event" : "events"} in London in ${monthName(month)} that have ended or are no longer listed. Each page is kept for reference.`}
      upcoming={[]}
      today={data.today}
      filters={[
        ...(older ? [{ label: `← ${monthName(older)}`, href: `/archive/${older}` }] : []),
        { label: "All months", href: "/archive" },
        ...(newer ? [{ label: `${monthName(newer)} →`, href: `/archive/${newer}` }] : []),
      ]}
      past={past}
      pastTitle={`Events in ${monthName(month)}`}
      related={<BrowseLinks {...data} />}
    />
  );
}
