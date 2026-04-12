import type { MetadataRoute } from "next";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/dashboard", "/api/", "/auth/", "/admin"],
      },
      {
        userAgent: ["GPTBot", "ChatGPT-User", "Google-Extended", "Claude-Web", "Applebot-Extended", "PerplexityBot", "Amazonbot"],
        allow: ["/", "/llms.txt", "/llms-full.txt", "/.well-known/"],
        disallow: ["/dashboard", "/api/", "/auth/", "/admin"],
      },
    ],
    sitemap: `${CANONICAL_SITE_ORIGIN}/sitemap.xml`,
  };
}
