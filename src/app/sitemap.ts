import type { MetadataRoute } from "next";
import { PRICING_VERSION } from "@/data/pricing";
import { siteUrl } from "@/lib/brand";

export default function sitemap(): MetadataRoute.Sitemap {
  // Content changes when prices are re-checked, so that date is the honest lastModified.
  const lastModified = new Date(`${PRICING_VERSION}T00:00:00Z`);
  return [
    { url: `${siteUrl()}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${siteUrl()}/guide`, lastModified, changeFrequency: "monthly", priority: 0.5 },
    { url: `${siteUrl()}/sources`, lastModified, changeFrequency: "weekly", priority: 0.6 },
    { url: `${siteUrl()}/privacy`, lastModified, changeFrequency: "monthly", priority: 0.3 },
  ];
}
