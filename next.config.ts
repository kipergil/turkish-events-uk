import type { NextConfig } from "next";

// Once the site has its own domain (NEXT_PUBLIC_SITE_URL), the old vercel.app address redirects
// there permanently, so Google moves every page's ranking over. Preview deployments are untouched.
const VERCEL_HOST = "turkish-events-uk.vercel.app";
const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
const toDomain = SITE && !SITE.includes(VERCEL_HOST)
  ? [{ source: "/:path*", has: [{ type: "host" as const, value: VERCEL_HOST }], destination: `${SITE}/:path*`, permanent: true }]
  : [];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  trailingSlash: false,
  // The advent calendar stays online but hidden from search engines (also set in the page's metadata).
  async headers() {
    return [
      { source: "/advent", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/js/advent.js", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
    ];
  },
  // The old static pages, moved to clean URLs. Permanent, so search engines carry their ranking over.
  async redirects() {
    return [
      ...toDomain,
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/explore.html", destination: "/explore", permanent: true },
      { source: "/restaurants.html", destination: "/restaurants", permanent: true },
      { source: "/advent.html", destination: "/advent", permanent: true },
      { source: "/about.html", destination: "/about", permanent: true },
      { source: "/data/events.js", destination: "/data/events.json", permanent: true },
      { source: "/data/restaurants.js", destination: "/data/restaurants.json", permanent: true },
    ];
  },
};

export default nextConfig;
