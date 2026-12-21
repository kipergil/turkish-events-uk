import { ImageResponse } from "next/og";
import { getEventBySlug } from "@/lib/data";
import { regionOf } from "@/lib/hubs";
import { titleDate } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";

// One 1200x630 card per event for link previews, Google Discover and the Event markup:
// the event's own images come from other sites in all shapes and sizes.
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Event card";
export const revalidate = 86400;

const CAT: Record<string, string> = {
  Music: "#2348B8", Party: "#C8372D", Talk: "#4B5E9C", Workshop: "#0F7F88", Exhibition: "#12665F", Film: "#7A3E8E",
  Business: "#6B7A2A", Festival: "#B7790B", Community: "#2E7D4F", "Food & drink": "#C25E1E", "Theatre & comedy": "#B03A6B",
  "Faith & spiritual": "#8A5A12", "Official & embassy": "#3A4A6B", Sport: "#1A7FBF", Tour: "#8C4A2F", Culture: "#566079",
};

/** Bricolage Grotesque (the site's face) as TrueType, only the glyphs the card uses. Falls back to the default font. */
async function brandFont(weight: number, text: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch(
      `https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@96,${weight}&text=${encodeURIComponent(text)}`,
    )).text();
    const url = css.match(/src: url\(([^)]+)\) format\('(?:truetype|opentype)'\)/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const ev = await getEventBySlug((await params).slug);
  const title = ev?.title ?? SITE_NAME;
  const accent = CAT[ev?.category ?? ""] ?? "#2348B8";
  const when = ev ? (ev.recurring ? ev.schedule || "Bookable any day" : titleDate(ev.start) + (ev.time ? ` · ${ev.time}` : "")) : "";
  const where = ev ? (ev.online ? "Online" : [ev.venue, ev.area || regionOf(ev)?.name].filter(Boolean).join(", ")) : "";
  const fs = title.length > 70 ? 54 : title.length > 40 ? 64 : 76;
  const text = `${title}${ev?.category ?? ""}${when}${where}${SITE_NAME}Turkish events in London, every morning`;
  const [bold, regular] = await Promise.all([brandFont(800, text), brandFont(500, text)]);
  const fonts = [
    ...(bold ? [{ name: "Brand", data: bold, weight: 800 as const, style: "normal" as const }] : []),
    ...(regular ? [{ name: "Brand", data: regular, weight: 500 as const, style: "normal" as const }] : []),
  ];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#16224A", color: "#fff", fontFamily: fonts.length ? "Brand" : "sans-serif" }}>
        <div style={{ display: "flex", height: 18, background: accent }} />
        <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "56px 72px", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {ev ? (
              <div style={{ display: "flex" }}>
                <div style={{ display: "flex", background: accent, borderRadius: 999, padding: "10px 24px", fontSize: 30, fontWeight: 800 }}>{ev.category}</div>
              </div>
            ) : null}
            <div style={{ display: "flex", marginTop: 34, fontSize: fs, fontWeight: 800, lineHeight: 1.08, letterSpacing: -1.5 }}>{title.slice(0, 110)}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 34, color: "#D7DEF7" }}>
            {when ? <div style={{ display: "flex", fontWeight: 800, color: "#fff" }}>{when}</div> : null}
            {where ? <div style={{ display: "flex", marginTop: 6 }}>{where.slice(0, 70)}</div> : null}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "22px 72px", background: "#2348B8", fontSize: 28 }}>
          <div style={{ display: "flex", fontWeight: 800 }}>{SITE_NAME}</div>
          <div style={{ display: "flex", color: "#D7DEF7" }}>Turkish events in London, every morning</div>
        </div>
      </div>
    ),
    { ...size, ...(fonts.length ? { fonts } : {}) },
  );
}
