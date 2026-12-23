import { Suspense } from "react";
import { dict } from "@/i18n";
import { crumbs, getLocale, JsonLd, pageMeta, type LocaleParams } from "@/lib/seo";
import { getContent } from "@/server/content";
import { SplitLines } from "@/components/motion/effects";
import { Gallery } from "@/components/site/Gallery";

export const generateMetadata = pageMeta("portfolio", "/portfolio");

export default async function Portfolio({ params }: LocaleParams) {
  const locale = await getLocale(params);
  const d = dict(locale), c = await getContent();
  return (
    <>
      <header className="gutter pt-[calc(var(--header)+7vh)] pb-10 text-center">
        <SplitLines as="h1" className="display-xl">{d.portfolio.title}</SplitLines>
        <p className="lead mt-6 text-ivory/80">{d.portfolio.lead}</p>
      </header>
      <Suspense><Gallery locale={locale} d={d} works={c.works} categories={c.portfolioCategories} masters={c.masters} /></Suspense>
      <JsonLd data={crumbs(locale, [[d.nav.portfolio, "/portfolio"]])} />
    </>
  );
}
