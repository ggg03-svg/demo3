import type { MetadataRoute } from "next";
import { locales, localeTags, site } from "@/config/site";
import { getContent } from "@/server/content";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { masters } = await getContent();
  const paths = ["", "/services", "/prices", "/masters", "/portfolio", "/about", "/contacts", "/booking", ...masters.map((m) => `/masters/${m.id}`)];
  return paths.flatMap((p) => locales.map((l) => ({
    url: `${site.url}/${l}${p}`,
    priority: p === "" ? 1 : p.startsWith("/masters/") ? 0.6 : 0.8,
    alternates: { languages: Object.fromEntries(locales.map((x) => [localeTags[x], `${site.url}/${x}${p}`])) },
  })));
}
