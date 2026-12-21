import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrowseLinks, HubPage } from "@/components/hub";
import { CATEGORIES, categoryBySlug, getBrowseData, regionOf } from "@/lib/hubs";
import { clip } from "@/lib/seo";
import { OG_BASE } from "@/lib/site";
import { languages, TR_PATHS } from "@/lib/i18n";


export const revalidate = 900;
export const dynamicParams = false;
export const generateStaticParams = () => CATEGORIES.map((c) => ({ slug: c.slug }));

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = categoryBySlug((await params).slug);
  if (!c) return {};
  const { upcoming, past } = await getBrowseData();
  const n = upcoming.filter((e) => e.category === c.name).length;
  const empty = !n && !past.some((e) => e.category === c.name);
  const description = clip(`${n ? `${n} upcoming. ` : ""}${c.intro} Refreshed every morning.`);
  const path = `/category/${c.slug}`;
  return {
    title: c.title,
    description,
    alternates: { canonical: path, languages: languages(path) },
    // A category with nothing listed, now or before, is a thin page: keep it out of the index until it has events.
    ...(empty ? { robots: { index: false, follow: true } } : {}),
    openGraph: { ...OG_BASE, url: path, title: c.title, description },
  };
}

export default async function CategoryPage({ params }: Props) {
  const c = categoryBySlug((await params).slug);
  if (!c) notFound();
  const data = await getBrowseData();
  const upcoming = data.upcoming.filter((e) => e.category === c.name);
  const past = data.past.filter((e) => e.category === c.name).slice(0, 12);
  const regions = new Map<string, { name: string; n: number }>();
  for (const e of upcoming) {
    const r = regionOf(e);
    if (r) regions.set(r.slug, { name: r.name, n: (regions.get(r.slug)?.n ?? 0) + 1 });
  }
  const path = `/category/${c.slug}`;
  return (
    <HubPage
      altPath={TR_PATHS[path]}
      path={path}
      crumbs={[{ name: "Events", path: "/events" }, { name: c.name, path }]}
      title={c.title}
      intro={c.intro}
      upcoming={upcoming}
      today={data.today}
      filters={[...regions].map(([slug, r]) => ({ label: r.name, href: `/london/${slug}`, count: r.n }))}
      past={past}
      pastTitle={`Past ${c.name.toLowerCase()} events`}
      emptyText={`No ${c.name.toLowerCase()} events are listed at the moment. New events are added every morning; see what else is on below.`}
      related={<BrowseLinks {...data} />}
    />
  );
}
