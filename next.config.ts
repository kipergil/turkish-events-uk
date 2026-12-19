import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  trailingSlash: false,
  // The old static pages, moved to clean URLs. Permanent, so search engines carry their ranking over.
  async redirects() {
    return [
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
