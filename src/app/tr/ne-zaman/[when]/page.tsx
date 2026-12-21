import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrowseLinks, HubPage } from "@/components/hub";
import { WHEN, getBrowseData, inWindow, windowRange } from "@/lib/hubs";
import { TR_WHEN, trWhenBySlug } from "@/lib/i18n";
import { trMeta, trSpan } from "@/lib/tr-meta";

export const revalidate = 900;
export const dynamicParams = false;
export const generateStaticParams = () => Object.values(TR_WHEN).map((w) => ({ when: w.slug }));

type Props = { params: Promise<{ when: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const w = trWhenBySlug((await params).when);
  if (!w) return {};
  const { upcoming, today } = await getBrowseData();
  const range = windowRange(w.key, today);
  const n = inWindow(upcoming, range).length;
  return trMeta(`/tr/ne-zaman/${w.slug}`, `/whats-on/${w.key}`, w.title, `${trSpan(range)}: Londra'da ${n} Türk etkinliği. ${w.intro}`);
}

export default async function TrWhenPage({ params }: Props) {
  const w = trWhenBySlug((await params).when);
  if (!w) notFound();
  const data = await getBrowseData();
  const range = windowRange(w.key, data.today);
  const path = `/tr/ne-zaman/${w.slug}`;
  return (
    <HubPage
      lang="tr"
      altPath={`/whats-on/${w.key}`}
      path={path}
      crumbs={[{ name: "Etkinlikler", path: "/tr" }, { name: w.name, path }]}
      title={w.title}
      intro={`${trSpan(range)}. ${w.intro}`}
      upcoming={inWindow(data.upcoming, range)}
      today={data.today}
      filters={WHEN.map((x) => ({ label: TR_WHEN[x.slug]!.name, href: `/tr/ne-zaman/${TR_WHEN[x.slug]!.slug}`, count: data.windowCounts[x.slug], current: x.slug === w.key }))}
      emptyText="Bu tarihler için henüz etkinlik yok. Her sabah yeni etkinlikler eklenir; aşağıda başka neler olduğuna bakın."
      related={<BrowseLinks {...data} lang="tr" />}
    />
  );
}
