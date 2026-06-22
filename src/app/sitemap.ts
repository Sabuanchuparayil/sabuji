import type { MetadataRoute } from "next";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = CANONICAL_SITE_ORIGIN;
  const now = new Date().toISOString();

  return [
    { url: base, lastModified: now, changeFrequency: "weekly", priority: 1.0 },
    { url: `${base}/pricing`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${base}/pulse-scan`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/pulse/restaurants`, lastModified: now, changeFrequency: "monthly", priority: 0.85 },
    { url: `${base}/pulse/salons`, lastModified: now, changeFrequency: "monthly", priority: 0.85 },
    { url: `${base}/pulse/clinics`, lastModified: now, changeFrequency: "monthly", priority: 0.85 },
    { url: `${base}/pulse/retail`, lastModified: now, changeFrequency: "monthly", priority: 0.85 },
    { url: `${base}/pulse/agencies`, lastModified: now, changeFrequency: "monthly", priority: 0.85 },
    { url: `${base}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/data-deletion`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
  ];
}
