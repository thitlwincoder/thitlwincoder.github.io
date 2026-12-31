import type { MetadataRoute } from "next";

export const dynamic = "force-static";
import { site } from "@/content/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = site.url.replace(/\/$/, "");
  const now = new Date();

  return [
    { url: `${base}/`, lastModified: now, changeFrequency: "monthly" as const, priority: 1 },
  ];
}
