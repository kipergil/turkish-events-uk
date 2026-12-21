import type { Metadata } from "next";
import { BrowseLinks, HubPage } from "@/components/hub";
import { WHEN, getBrowseData } from "@/lib/hubs";
import { TR_WHEN } from "@/lib/i18n";
import { trMeta } from "@/lib/tr-meta";

export const revalidate = 900;

export async function generateMetadata(): Promise<Metadata> {
  const { upcoming } = await getBrowseData();
  return {
    ...trMeta("/tr", "/", "Londra'daki Türk etkinlikleri, her gün güncel",
      `Londra'da ${upcoming.length} yaklaşan Türk etkinliği: konserler, partiler, meyhane geceleri, söyleşiler, atölyeler, film, tiyatro, futbol, festivaller, sergiler ve topluluk etkinlikleri. Her sabah yenilenir.`),
    title: { absolute: "Londra'daki Türk etkinlikleri: Turkish Events UK" },
  };
}

export default async function TrHome() {
  const data = await getBrowseData();
  return (
    <HubPage
      lang="tr"
      altPath="/"
      path="/tr"
      crumbs={[{ name: "Etkinlikler", path: "/tr" }]}
      title="Londra'daki Türk etkinlikleri"
      intro={`${data.upcoming.length} yaklaşan etkinlik, bu hafta ${data.windowCounts["this-week"] ?? 0}. Konserler, kulüp geceleri, meyhane, söyleşiler, atölyeler, film, tiyatro, futbol, festivaller ve topluluk buluşmaları; Turkish Events UK her sabah yeniler. Etkinlik sayfaları orijinal dillerinde gösterilir.`}
      upcoming={data.upcoming}
      today={data.today}
      filters={WHEN.map((w) => ({ label: TR_WHEN[w.slug]!.name, href: `/tr/ne-zaman/${TR_WHEN[w.slug]!.slug}`, count: data.windowCounts[w.slug] }))}
      emptyText="Her sabah yeni etkinlikler eklenir."
      related={<BrowseLinks {...data} lang="tr" />}
    />
  );
}
