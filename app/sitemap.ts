import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${site.url}/`, changeFrequency: "weekly", priority: 1, alternates: { languages: { ar: `${site.url}/`, en: `${site.url}/en` } } },
    { url: `${site.url}/en`, changeFrequency: "weekly", priority: 0.8, alternates: { languages: { ar: `${site.url}/`, en: `${site.url}/en` } } },
  ];
}
