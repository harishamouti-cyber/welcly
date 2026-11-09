import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/config";
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/dashboard",
        "/api/",
        "/auth/",
        "/login",
        "/a/",
        "/demo-shop",
      ],
    },
    sitemap: `${appUrl}/sitemap.xml`,
  };
}
