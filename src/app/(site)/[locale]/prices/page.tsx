import { dict } from "@/i18n";
import { crumbs, getLocale, JsonLd, pageMeta, type LocaleParams } from "@/lib/seo";
import { getContent } from "@/server/content";
import { SplitLines } from "@/components/motion/effects";
import { PriceList } from "@/components/site/PriceList";

export const generateMetadata = pageMeta("prices", "/prices");

export default async function Prices({ params }: LocaleParams) {
  const locale = await getLocale(params);
  const d = dict(locale), c = await getContent();
  return (
    <>
      <div className="gutter mx-auto max-w-[92rem] pt-[calc(var(--header)+8vh)] pb-28">
        <header className="mb-12 grid items-end gap-6 md:mb-16 md:grid-cols-[1.6fr_1fr]">
          <SplitLines as="h1" className="display-lg">{d.prices.title}</SplitLines>
          <div><p className="lead text-ivory/80">{d.prices.lead}</p><p className="mt-3 text-sm text-gold">{d.prices.note}</p></div>
        </header>
        <PriceList locale={locale} d={d} services={c.services} categories={c.categories} masters={c.masters} />
      </div>
      <JsonLd data={crumbs(locale, [[d.nav.prices, "/prices"]])} />
    </>
  );
}
