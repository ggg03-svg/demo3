import "server-only";
import { unstable_cache } from "next/cache";
import { db } from "./db";
import { t, type L10n } from "./l10n";

export { t };
export type { L10n };
export type Category = { id: string; name: L10n; description: L10n; image: string; sort: number; active: boolean };
export type Service = {
  id: string; category_id: string; name: L10n; description: L10n; price: number; price_from: boolean;
  duration_min: number; image: string; popular: boolean; active: boolean; sort: number; masters: string[];
};
export type Master = {
  id: string; name: L10n; role: L10n; bio: L10n; experience_years: number; photo: string; active: boolean; sort: number; services: string[];
};
export type PortfolioCategory = { id: string; name: L10n; sort: number };
export type Work = {
  id: string; category_id: string; master_id: string | null; title: L10n; description: L10n; image: string;
  width: number; height: number; featured: boolean; sort: number;
};
export type Review = { id: string; author: string; body: L10n; service: L10n; is_demo: boolean; active: boolean; sort: number };
export type DayHours = {
  master_id: string | null; weekday: number; is_working: boolean; start_min: number; end_min: number; break_start: number | null; break_end: number | null;
};
export type TimeOff = { id: string; master_id: string | null; date_from: string; date_to: string; reason: string };

export const CONTENT_TAG = "content";

/** Everything editable, uncached: the admin panel reads this. */
export async function loadContent() {
  const { query } = await db();
  const [categories, services, masters, portfolioCategories, works, reviews, schedule, timeOff] = await Promise.all([
    query<Category>("select * from categories order by sort, id"),
    query<Service>(`select s.*, coalesce((select json_agg(ms.master_id order by m.sort) from master_services ms join masters m on m.id = ms.master_id
      where ms.service_id = s.id and m.active), '[]'::json) as masters from services s order by s.sort, s.id`),
    query<Master>(`select m.*, coalesce((select json_agg(ms.service_id order by s.sort) from master_services ms join services s on s.id = ms.service_id
      where ms.master_id = m.id), '[]'::json) as services from masters m order by m.sort, m.id`),
    query<PortfolioCategory>("select * from portfolio_categories order by sort, id"),
    query<Work>("select id, category_id, master_id, title, description, image, width, height, featured, sort from portfolio order by sort, created_at desc"),
    query<Review>("select * from reviews order by sort, id"),
    query<DayHours>("select master_id, weekday, is_working, start_min, end_min, break_start, break_end from weekly_schedule order by weekday"),
    query<TimeOff>("select id, master_id, date_from::text, date_to::text, reason from time_off order by date_from"),
  ]);
  return { categories, services, masters, portfolioCategories, works, reviews, schedule, timeOff };
}

/** Published content for the site: cached, refreshed the moment the admin saves something. */
export const getContent = unstable_cache(
  async () => {
    const c = await loadContent();
    const categories = c.categories.filter((x) => x.active);
    const live = new Set(categories.map((x) => x.id));
    const services = c.services.filter((x) => x.active && live.has(x.category_id));
    const ids = new Set(services.map((s) => s.id));
    return {
      categories,
      services,
      masters: c.masters.filter((m) => m.active).map((m) => ({ ...m, services: m.services.filter((s) => ids.has(s)) })),
      portfolioCategories: c.portfolioCategories,
      works: c.works,
      reviews: c.reviews.filter((r) => r.active),
      hours: c.schedule.filter((s) => s.master_id === null),
    };
  },
  ["site-content-v1"],
  { tags: [CONTENT_TAG], revalidate: 300 },
);
export type SiteContent = Awaited<ReturnType<typeof getContent>>;
