import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      // Item pages are built on each request, there are thousands of them, and
      // they are already noindex. Share images stay open for link previews.
      allow: ["/", "/restaurant/*/opengraph-image"],
      disallow: ["/restaurant/*/", "/api/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
