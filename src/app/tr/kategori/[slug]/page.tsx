import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrowseLinks, HubPage } from "@/components/hub";
import { categoryByName, getBrowseData, regionOf } from "@/lib/hubs";
import { TR_CAT, TR_REGION, trCategoryBySlug } from "@/lib/i18n";
import { trMeta } from "@/lib/tr-meta";

export const revalidate = 900;
export const dynamicParams = false;
export const generateStaticParams = () => Object.values(TR_CAT).map((c) => ({ slug: c.slug }));

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = trCategoryBySlug((await params).slug);
  if (!c) return {};
  const { upcoming, past } = await getBrowseData();
  const n = upcoming.filter((e) => e.category === c.key).length;
  const empty = !n && !past.some((e) => e.category === c.key);
  return trMeta(`/tr/kategori/${c.slug}`, `/category/${categoryByName(c.key)!.slug}`, c.title,
    `${n ? `${n} yaklaşan etkinlik. ` : ""}${c.intro} Her sabah yenilenir.`, empty);
}

export default async function TrCategoryPage({ params }: Props) {
  const c = trCategoryBySlug((await params).slug);
  if (!c) notFound();
  const data = await getBrowseData();
  const upcoming = data.upcoming.filter((e) => e.category === c.key);
  const past = data.past.filter((e) => e.category === c.key).slice(0, 12);
  const regions = new Map<string, number>();
  for (const e of upcoming) {
    const r = regionOf(e);
    if (r) regions.set(r.slug, (regions.get(r.slug) ?? 0) + 1);
  }
  const path = `/tr/kategori/${c.slug}`;
  return (
    <HubPage
      lang="tr"
      altPath={`/category/${categoryByName(c.key)!.slug}`}
      path={path}
      crumbs={[{ name: "Etkinlikler", path: "/tr" }, { name: c.name, path }]}
      title={c.title}
      intro={c.intro}
      upcoming={upcoming}
      today={data.today}
      filters={[...regions].map(([slug, n]) => ({ label: TR_REGION[slug]!.name, href: `/tr/londra/${TR_REGION[slug]!.slug}`, count: n }))}
      past={past}
      pastTitle={`Geçmiş etkinlikler: ${c.name.toLocaleLowerCase("tr-TR")}`}
      emptyText="Bu türde şu an listelenen etkinlik yok. Her sabah yeni etkinlikler eklenir; aşağıda başka neler olduğuna bakın."
      related={<BrowseLinks {...data} lang="tr" />}
    />
  );
}
