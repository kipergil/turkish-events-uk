/**
 * Turkish versions of the landing pages (/tr). Event pages themselves stay in their original
 * language; the Turkish hubs list them with Turkish labels and link to them.
 */
import { CATEGORIES, REGIONS, WHEN } from "@/lib/hubs";

export type Lang = "en" | "tr";

export const TR_CAT: Record<string, { name: string; slug: string; title: string; intro: string }> = {
  Music: { name: "Müzik", slug: "muzik", title: "Londra'da Türk konserleri ve canlı müzik",
    intro: "Londra'da sahne alan Türk şarkıcılar, gruplar ve DJ'ler: O2'den küçük barlara arena konserleri, türkü ve fasıl geceleri, caz ve rock." },
  Party: { name: "Parti", slug: "parti", title: "Londra'da Türk partileri ve kulüp geceleri",
    intro: "Londra'da Türk kulüp geceleri, temalı partiler, yılbaşı ve öğrenci geceleri: poptan arabeske, 90'lar nostaljisine." },
  "Food & drink": { name: "Yeme içme", slug: "yeme-icme", title: "Londra'da Türk yeme içme etkinlikleri",
    intro: "Londra'da meyhane geceleri, supper club'lar, tadımlar, kahvaltılar ve Türk mutfağını kutlayan pop-up'lar." },
  Talk: { name: "Söyleşi", slug: "soylesi", title: "Londra'da Türkçe söyleşiler, konferanslar ve kitap etkinlikleri",
    intro: "Üniversitelerde, müzelerde ve topluluk mekanlarında Türkiye, tarihi, siyaseti ve kültürü üzerine söyleşiler, paneller ve kitap tanıtımları." },
  Workshop: { name: "Atölye", slug: "atolye", title: "Londra'da Türk atölyeleri ve kursları",
    intro: "Londra'da uygulamalı atölyeler: Türk kahvesi, ebru, yemek, seramik, hat, dans ve dil." },
  Exhibition: { name: "Sergi", slug: "sergi", title: "Londra'da Türk sanatı ve sergiler",
    intro: "Londra'daki galeri ve müzelerde Türk sanatçıların sergileri, Anadolu ve Osmanlı sanatı ve tarihi üzerine gösteriler." },
  Film: { name: "Film", slug: "film", title: "Londra'da Türk filmi gösterimleri",
    intro: "Londra'da Türk sineması: festival gösterimleri, galalar, retrospektifler ve söyleşili film geceleri." },
  "Theatre & comedy": { name: "Tiyatro ve komedi", slug: "tiyatro-komedi", title: "Londra'da Türk tiyatrosu ve stand-up",
    intro: "Londra'da Türkçe ve İngilizce oyunlar, stand-up gösterileri ve sahne şovları." },
  Festival: { name: "Festival", slug: "festival", title: "Londra'da Türk festivalleri",
    intro: "Londra ve çevresinde Türk festivalleri, fuarlar ve büyük topluluk kutlamaları." },
  Community: { name: "Topluluk", slug: "topluluk", title: "Londra'da Türk topluluk etkinlikleri",
    intro: "Londra'daki Türkçe konuşanlar için buluşmalar, yardım etkinlikleri ve tanışma geceleri." },
  Business: { name: "İş dünyası", slug: "is-dunyasi", title: "Londra'da Türk iş ve networking etkinlikleri",
    intro: "Londra'da Türk ve İngiliz-Türk profesyoneller için iş forumları, ticaret fuarları ve networking etkinlikleri." },
  Sport: { name: "Spor", slug: "spor", title: "Londra'da Türk futbolu ve spor etkinlikleri",
    intro: "Londra'da maç yayınları, Türk milli takımı ve Süper Lig derbileri dahil futbol ve spor etkinlikleri." },
  "Faith & spiritual": { name: "İnanç ve maneviyat", slug: "inanc", title: "Londra'da dini ve manevi Türk etkinlikleri",
    intro: "Londra'daki Türk topluluğu için dini buluşmalar, sema törenleri, tasavvuf müziği ve sohbetler." },
  "Official & embassy": { name: "Resmi ve büyükelçilik", slug: "resmi", title: "Londra'da büyükelçilik ve resmi Türk etkinlikleri",
    intro: "Londra'da Türkiye Büyükelçiliği, başkonsolosluk ve resmi kurumların etkinlikleri: anmalar, resepsiyonlar ve hizmetler." },
  Tour: { name: "Tur", slug: "tur", title: "Londra'da Türkçe turlar ve yürüyüşler",
    intro: "Londra'da Türkçe rehberli turlar ve yürüyüşler, şehirdeki Osmanlı ve Türk mirası turları." },
  Culture: { name: "Kültür", slug: "kultur", title: "Londra'da Türk kültür etkinlikleri",
    intro: "Tek bir kutuya sığmayan Türk kültür etkinlikleri: miras günleri, okumalar, açık günler ve daha fazlası." },
};

export const TR_REGION: Record<string, { name: string; slug: string; title: string; intro: string }> = {
  central: { name: "Merkez Londra", slug: "merkez", title: "Merkez Londra'da Türk etkinlikleri",
    intro: "West End, City, Soho, Fitzrovia, Holborn ve çevresinde Türk etkinlikleri: konserler, söyleşiler, sergiler ve gece hayatı." },
  north: { name: "Kuzey Londra", slug: "kuzey", title: "Kuzey Londra'da Türk etkinlikleri",
    intro: "Kuzey Londra, Türk Londrası'nın kalbi: Green Lanes, Haringey, Enfield, Islington, Camden ve ötesi." },
  east: { name: "Doğu Londra", slug: "dogu", title: "Doğu Londra'da Türk etkinlikleri",
    intro: "Hackney, Dalston, Shoreditch, Hoxton, Stratford ve doğu Londra'nın geri kalanında Türk etkinlikleri." },
  south: { name: "Güney Londra", slug: "guney", title: "Güney Londra'da Türk etkinlikleri",
    intro: "Nehrin güneyinde Türk etkinlikleri: Greenwich, Southwark, Lambeth, Croydon ve çevresi." },
  west: { name: "Batı Londra", slug: "bati", title: "Batı Londra'da Türk etkinlikleri",
    intro: "Kensington, Chelsea, Hammersmith, Ealing ve batı Londra'nın geri kalanında Türk etkinlikleri." },
};

export const TR_WHEN: Record<string, { name: string; slug: string; title: string; intro: string }> = {
  today: { name: "Bugün", slug: "bugun", title: "Bugün Londra'daki Türk etkinlikleri",
    intro: "Bugün Londra'da olan her Türk etkinliği, şu an açık olan sergi ve gösteriler dahil." },
  "this-weekend": { name: "Bu hafta sonu", slug: "bu-hafta-sonu", title: "Bu hafta sonu Londra'daki Türk etkinlikleri",
    intro: "Bu hafta sonu, cuma'dan pazar'a Londra'da Türk konserleri, partiler, meyhane geceleri, söyleşiler ve aile günleri." },
  "this-week": { name: "Bu hafta", slug: "bu-hafta", title: "Bu hafta Londra'daki Türk etkinlikleri",
    intro: "Bugünden pazar gününe kadar Londra'daki Türk topluluğu için neler var." },
  "next-week": { name: "Gelecek hafta", slug: "gelecek-hafta", title: "Gelecek hafta Londra'daki Türk etkinlikleri",
    intro: "Önceden planlayın: gelecek pazartesiden pazara Londra'daki Türk etkinlikleri." },
};

const byTrSlug = <T extends { slug: string }>(m: Record<string, T>, slug: string) => {
  const hit = Object.entries(m).find(([, v]) => v.slug === slug);
  return hit ? { key: hit[0], ...hit[1] } : undefined;
};
export const trCategoryBySlug = (slug: string) => byTrSlug(TR_CAT, slug);
export const trRegionBySlug = (slug: string) => byTrSlug(TR_REGION, slug);
export const trWhenBySlug = (slug: string) => byTrSlug(TR_WHEN, slug);

/** English path -> Turkish path for every page that has both. */
export const TR_PATHS: Record<string, string> = {
  "/": "/tr",
  ...Object.fromEntries(WHEN.map((w) => [`/whats-on/${w.slug}`, `/tr/ne-zaman/${TR_WHEN[w.slug]!.slug}`])),
  ...Object.fromEntries(CATEGORIES.map((c) => [`/category/${c.slug}`, `/tr/kategori/${TR_CAT[c.name]!.slug}`])),
  ...Object.fromEntries(REGIONS.map((r) => [`/london/${r.slug}`, `/tr/londra/${TR_REGION[r.slug]!.slug}`])),
};

/** hreflang alternates for a page that exists in both languages (pass the English path). */
export function languages(enPath: string) {
  const tr = TR_PATHS[enPath];
  return tr ? { "en-GB": enPath, tr, "x-default": enPath } : undefined;
}

export const catName = (name: string, lang: Lang) => (lang === "tr" ? TR_CAT[name]?.name ?? name : name);

/** Interface words used by shared components. */
export const T = {
  en: {
    locale: "en-GB",
    skip: "Skip to content", events: "Events", map: "See on Map", venues: "Venues", advent: "Advent", adventLong: " calendar",
    about: "About", support: "Support", weekend: "Weekend", mapShort: "Map", mainMenu: "Main menu", quickMenu: "Quick menu",
    allDay: "All day", until: "Until", online: "Online event", onNow: "On now", bookable: "Bookable any day",
    onNowNote: "Already open or bookable any day, so you can go whenever suits you",
    noEvents: "No upcoming events right now", addedDaily: "New events are added every morning.",
    upcoming: (n: number) => `${n} upcoming ${n === 1 ? "event" : "events"}`,
    recentlyEnded: "Recently ended", browseMore: "Browse more", nothingNow: "Nothing listed right now", breadcrumb: "Breadcrumb",
    narrow: "Narrow down",
    footNote: "Listings are gathered automatically from public event pages and refreshed every morning. Dates, times, prices and availability can change, so check the organiser's page before you go or buy tickets.",
    when: "When", type: "Type of event", area: "Part of London", switchLabel: "Türkçe", switchLang: "tr",
    sponsored: "Sponsored", community: "Community pick", offer: "Reader offer", code: "code",
  },
  tr: {
    locale: "tr-TR",
    skip: "İçeriğe geç", events: "Etkinlikler", map: "Harita", venues: "Mekanlar", advent: "Advent", adventLong: " takvimi",
    about: "Hakkında", support: "Destek ol", weekend: "Hafta sonu", mapShort: "Harita", mainMenu: "Ana menü", quickMenu: "Hızlı menü",
    allDay: "Tüm gün", until: "Bitiş", online: "Çevrimiçi etkinlik", onNow: "Şu an açık", bookable: "Her gün rezervasyon",
    onNowNote: "Zaten açık ya da her gün rezerve edilebilir, istediğiniz zaman gidebilirsiniz",
    noEvents: "Şu an yaklaşan etkinlik yok", addedDaily: "Her sabah yeni etkinlikler eklenir.",
    upcoming: (n: number) => `${n} yaklaşan etkinlik`,
    recentlyEnded: "Yakın zamanda bitenler", browseMore: "Daha fazlasına göz at", nothingNow: "Şu an listelenen etkinlik yok", breadcrumb: "Sayfa yolu",
    narrow: "Daralt",
    footNote: "Etkinlikler herkese açık etkinlik sayfalarından otomatik toplanır ve her sabah yenilenir. Tarih, saat, fiyat ve bilet durumu değişebilir; gitmeden ya da bilet almadan önce düzenleyicinin sayfasına bakın. Etkinlik sayfaları orijinal dillerinde (çoğunlukla İngilizce) gösterilir.",
    when: "Ne zaman", type: "Etkinlik türü", area: "Londra'nın bölgesi", switchLabel: "English", switchLang: "en",
    sponsored: "Sponsorlu", community: "Topluluk desteği", offer: "Okura özel", code: "kod",
  },
} as const;
