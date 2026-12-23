import "server-only";
import { site } from "@/config/site";
import type { Post } from "@/components/home/sections";
import type { Work } from "./content";
import { t } from "./l10n";

/** Latest posts when INSTAGRAM_ACCESS_TOKEN is set (Instagram API with Instagram Login), otherwise works from the portfolio. */
export async function instagramPosts(works: Work[], locale: string): Promise<Post[]> {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN;
  if (token) {
    try {
      const res = await fetch(`https://graph.instagram.com/me/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink&limit=12&access_token=${token}`, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(5000) });
      const { data } = (await res.json()) as { data?: { id: string; caption?: string; media_type: string; media_url: string; thumbnail_url?: string; permalink: string }[] };
      if (data?.length) return data.map((p) => ({ id: p.id, image: p.media_type === "VIDEO" ? p.thumbnail_url ?? p.media_url : p.media_url, url: p.permalink, alt: (p.caption ?? "").slice(0, 120) }));
    } catch (e) {
      console.error("instagram", e instanceof Error ? e.message : e);
    }
  }
  return [...works].reverse().slice(0, 10).map((w) => ({ id: w.id, image: w.image, url: site.contacts.instagram ? `https://www.instagram.com/${site.contacts.instagram}` : `/${locale}/portfolio?work=${w.id}`, alt: t(w.title, locale) }));
}
