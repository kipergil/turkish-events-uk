import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrowseLinks, HubPage } from "@/components/hub";
import { REGIONS, categoryByName, getBrowseData, regionBySlug, regionOf } from "@/lib/hubs";
import { clip } from "@/lib/seo";
import { OG_BASE } from "@/lib/site";
import { languages, TR_PATHS } from "@/lib/i18n";


export const revalidate = 900;
export const dynamicParams = false;
export const generateStaticParams = () => REGIONS.map((r) => ({ region: r.slug }));

type Props = { params: Promise<{ region: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = regionBySlug((await params).region);
  if (!r) return {};
  const { upcoming, past } = await getBrowseData();
  const n = upcoming.filter((e) => regionOf(e)?.slug === r.slug).length;
  const empty = !n && !past.some((e) => regionOf(e)?.slug === r.slug);
  const description = clip(`${n ? `${n} upcoming. ` : ""}${r.intro} Refreshed every morning.`);
  const path = `/london/${r.slug}`;
  return { title: r.title, description, alternates: { canonical: path, languages: languages(path) }, ...(empty ? { robots: { index: false, follow: true } } : {}), openGraph: { ...OG_BASE, url: path, title: r.title, description } };
}

export default async function RegionPage({ params }: Props) {
  const r = regionBySlug((await params).region);
  if (!r) notFound();
  const data = await getBrowseData();
  const upcoming = data.upcoming.filter((e) => regionOf(e)?.slug === r.slug);
  const past = data.past.filter((e) => regionOf(e)?.slug === r.slug).slice(0, 12);
  const cats = new Map<string, number>();
  for (const e of upcoming) cats.set(e.category, (cats.get(e.category) ?? 0) + 1);
  const path = `/london/${r.slug}`;
  return (
    <HubPage
      altPath={TR_PATHS[path]}
      path={path}
      crumbs={[{ name: "Events", path: "/events" }, { name: r.name, path }]}
      title={r.title}
      intro={r.intro}
      upcoming={upcoming}
      today={data.today}
      filters={[...cats].map(([name, n]) => ({ label: name, href: `/category/${categoryByName(name)?.slug ?? "culture"}`, count: n }))}
      past={past}
      pastTitle={`Recently ended in ${r.name.replace(" London", " London")}`}
      emptyText="Nothing is listed here at the moment. New events are added every morning; see what else is on below."
      related={<BrowseLinks {...data} />}
    />
  );
}
