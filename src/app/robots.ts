import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/brand";

export default function robots(): MetadataRoute.Robots {
  return {
    // Shared reports are reached by link and stay out of search results.
    rules: { userAgent: "*", allow: "/", disallow: ["/r/", "/api/"] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
