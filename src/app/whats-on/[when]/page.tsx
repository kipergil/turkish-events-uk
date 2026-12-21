import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrowseLinks, HubPage } from "@/components/hub";
import { WHEN, getBrowseData, inWindow, whenBySlug, windowRange } from "@/lib/hubs";
import { clip, shortDate } from "@/lib/seo";
import { OG_BASE } from "@/lib/site";
import { languages, TR_PATHS } from "@/lib/i18n";


export const revalidate = 900;
export const dynamicParams = false;
export const generateStaticParams = () => WHEN.map((w) => ({ when: w.slug }));

type Props = { params: Promise<{ when: string }> };

const span = ([a, b]: [string, string]) => (a === b ? shortDate(a) : `${shortDate(a)} to ${shortDate(b)}`);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const w = whenBySlug((await params).when);
  if (!w) return {};
  const { upcoming, today } = await getBrowseData();
  const range = windowRange(w.slug, today);
  const n = inWindow(upcoming, range).length;
  const description = clip(`${span(range)}: ${n} Turkish ${n === 1 ? "event" : "events"} in London. ${w.intro}`);
  const path = `/whats-on/${w.slug}`;
  return { title: w.title, description, alternates: { canonical: path, languages: languages(path) }, openGraph: { ...OG_BASE, url: path, title: w.title, description } };
}

export default async function WhenPage({ params }: Props) {
  const w = whenBySlug((await params).when);
  if (!w) notFound();
  const data = await getBrowseData();
  const range = windowRange(w.slug, data.today);
  const upcoming = inWindow(data.upcoming, range);
  const path = `/whats-on/${w.slug}`;
  return (
    <HubPage
      altPath={TR_PATHS[path]}
      path={path}
      crumbs={[{ name: "Events", path: "/events" }, { name: w.name, path }]}
      title={w.title}
      intro={`${span(range)}. ${w.intro}`}
      upcoming={upcoming}
      today={data.today}
      filters={WHEN.map((x) => ({ label: x.name, href: `/whats-on/${x.slug}`, count: data.windowCounts[x.slug], current: x.slug === w.slug }))}
      emptyText="Nothing is listed for these dates yet. New events are added every morning; see what else is on below."
      related={<BrowseLinks {...data} />}
    />
  );
}
