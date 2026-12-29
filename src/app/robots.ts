import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // Scripts, styles and data stay crawlable: Google renders the interactive parts with them.
    rules: [{ userAgent: "*", allow: "/", disallow: ["/sign-in", "/sign-up", "/claim/", "/my-listings", "/admin/", "/api/"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
