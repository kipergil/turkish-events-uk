import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrowseLinks, HubPage } from "@/components/hub";
import { getBrowseData, regionOf } from "@/lib/hubs";
import { TR_CAT, TR_REGION, trRegionBySlug } from "@/lib/i18n";
import { trMeta } from "@/lib/tr-meta";

export const revalidate = 900;
export const dynamicParams = false;
export const generateStaticParams = () => Object.values(TR_REGION).map((r) => ({ region: r.slug }));

type Props = { params: Promise<{ region: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = trRegionBySlug((await params).region);
  if (!r) return {};
  const { upcoming, past } = await getBrowseData();
  const n = upcoming.filter((e) => regionOf(e)?.slug === r.key).length;
  const empty = !n && !past.some((e) => regionOf(e)?.slug === r.key);
  return trMeta(`/tr/londra/${r.slug}`, `/london/${r.key}`, r.title, `${n ? `${n} yaklaşan etkinlik. ` : ""}${r.intro}`, empty);
}

export default async function TrRegionPage({ params }: Props) {
  const r = trRegionBySlug((await params).region);
  if (!r) notFound();
  const data = await getBrowseData();
  const upcoming = data.upcoming.filter((e) => regionOf(e)?.slug === r.key);
  const past = data.past.filter((e) => regionOf(e)?.slug === r.key).slice(0, 12);
  const cats = new Map<string, number>();
  for (const e of upcoming) cats.set(e.category, (cats.get(e.category) ?? 0) + 1);
  const path = `/tr/londra/${r.slug}`;
  return (
    <HubPage
      lang="tr"
      altPath={`/london/${r.key}`}
      path={path}
      crumbs={[{ name: "Etkinlikler", path: "/tr" }, { name: r.name, path }]}
      title={r.title}
      intro={r.intro}
      upcoming={upcoming}
      today={data.today}
      filters={[...cats].map(([name, n]) => ({ label: TR_CAT[name]?.name ?? name, href: `/tr/kategori/${TR_CAT[name]?.slug ?? "kultur"}`, count: n }))}
      past={past}
      pastTitle={`${r.name}: yakın zamanda bitenler`}
      emptyText="Burada şu an listelenen etkinlik yok. Her sabah yeni etkinlikler eklenir; aşağıda başka neler olduğuna bakın."
      related={<BrowseLinks {...data} lang="tr" />}
    />
  );
}
