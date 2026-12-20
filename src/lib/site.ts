export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://turkish-events-uk.vercel.app").replace(/\/$/, "");
export const SITE_NAME = "Turkish Events UK";
export const SITE_TAGLINE = "Turkish events and food in London, refreshed every morning.";
export const INSTAGRAM_URL = "https://www.instagram.com/turkish.events.uk/";
export const KOFI_URL = "https://ko-fi.com/kipergil";
export const OG_IMAGE = { url: "/og-image.png", width: 1200, height: 630, alt: "Turkish Events UK: Turkish events in London, refreshed every morning" };

/** Open Graph fields every page shares. A page's own `openGraph` replaces the layout's completely,
 * so each page spreads this in; otherwise og:site_name, og:locale and the default image go missing. */
export const OG_BASE = { type: "website" as const, siteName: SITE_NAME, locale: "en_GB", images: [OG_IMAGE] };

export const abs = (path: string) => `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;

/** JSON for an inline <script>: no "</script>" or "<!--" can end it early. */
export const safeJson = (value: unknown) =>
  JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
