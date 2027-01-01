import type { Metadata, Viewport } from "next";
import { OG_IMAGE, SITE_NAME, SITE_URL } from "@/lib/site";

const googleCodes = (process.env.GOOGLE_SITE_VERIFICATION ?? "").split(",").map((c) => c.trim()).filter(Boolean);

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME}: the Daily Feed`, template: `%s: ${SITE_NAME}` },
  description:
    "The daily feed of Turkish events across the UK, currently covering London: concerts and club nights, meyhane, talks and workshops, film and theatre, football and other sport, festivals, exhibitions, faith, embassy and community events. Refreshed every morning.",
  applicationName: SITE_NAME,
  icons: { icon: [{ url: "/favicon.svg", type: "image/svg+xml" }], apple: "/apple-touch-icon.png" },
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_GB", images: [OG_IMAGE] },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  // Comma-separated: one code per Search Console property (keep old ones so they stay verified).
  ...(googleCodes.length ? { verification: { google: googleCodes } } : {}),
};

export const viewport: Viewport = { themeColor: "#2348B8", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&display=swap" />
        <link rel="alternate" type="application/json" href="/data/events.json" title="Events feed (JSON)" />
        <script async src="https://umami-kips-u25134.vm.elestio.app/script.js" data-website-id="ad96eba0-dabf-4c5b-87c1-26567e4b8c0e" data-domains="www.turkish-events-uk.xyz,turkish-events-uk.xyz,turkish-events-uk.vercel.app" />
        <script defer src="/js/sponsor.js" />
        <script defer src="/js/track.js" />
        <script defer src="https://kipergil.github.io/feedback/feedback.js?v=1" data-endpoint="https://directus-kips-u25134.vm.elestio.app" data-app="Turkish Events UK" data-position="left" />
      </head>
      {/* Pages may add a class to <body> before first paint (the advent calendar does). */}
      <body suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
