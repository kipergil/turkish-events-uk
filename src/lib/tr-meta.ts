import type { Metadata } from "next";
import { clip } from "@/lib/seo";
import { OG_BASE } from "@/lib/site";

/** Metadata for a Turkish page that mirrors an English one. */
export function trMeta(trPath: string, enPath: string, title: string, description: string, noindex = false): Metadata {
  const d = clip(description);
  return {
    title,
    description: d,
    alternates: { canonical: trPath, languages: { "en-GB": enPath, tr: trPath, "x-default": enPath } },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: { ...OG_BASE, url: trPath, title, description: d, locale: "tr_TR" },
  };
}

const fmt = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", timeZone: "UTC" });
export const trDate = (s: string) => fmt.format(new Date(`${s}T12:00:00Z`));
export const trSpan = ([a, b]: [string, string]) => (a === b ? trDate(a) : `${trDate(a)} – ${trDate(b)}`);
