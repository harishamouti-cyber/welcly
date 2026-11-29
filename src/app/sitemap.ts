import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/config";
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    "/",
    "/how",
    "/pricing",
    "/grader",
    "/vs/chatbase",
    "/vs/tidio",
    "/vs/gorgias",
    "/about",
    "/example",
    "/changelog",
    "/privacy",
    "/terms",
  ].map((path) => ({
    url: `${appUrl}${path}`,
    lastModified: "2026-11-30",
    changeFrequency: "monthly",
  }));
}
