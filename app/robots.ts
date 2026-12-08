import type { MetadataRoute } from "next";
import { allowIndexing } from "@/lib/seo";
import { site } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  // DEMO: everything is disallowed until ALLOW_INDEXING=true.
  return allowIndexing
    ? { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] }, sitemap: `${site.url}/sitemap.xml` }
    : { rules: { userAgent: "*", disallow: "/" } };
}
