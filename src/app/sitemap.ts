import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/config";
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    "/",
    "/how",
    "/pricing",
    "/install",
    "/grader",
    "/ai-check",
    "/for/salons",
    "/for/cafes",
    "/for/clinics",
    "/for/boutiques",
    "/for/studios",
    "/docs/api",
    "/vs/shopify-inbox",
    "/vs/chatbase",
    "/vs/tidio",
    "/vs/gorgias",
    "/vs/intercom-fin",
    "/about",
    "/example",
    "/changelog",
    "/status",
    "/accuracy",
    "/privacy",
    "/dpa",
    "/terms",
  ].map((path) => ({
    url: `${appUrl}${path}`,
    lastModified: "2026-11-30",
    changeFrequency: "monthly",
  }));
}
