import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/config";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/how", "/pricing", "/about", "/example", "/privacy", "/terms"].map(
    (path) => ({
      url: `${appUrl}${path}`,
      lastModified: "2026-11-09",
      changeFrequency: "monthly",
    }),
  );
}
