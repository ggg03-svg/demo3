import { dict } from "@/i18n";
import { site } from "@/config/site";
import { crumbs, getLocale, JsonLd, pageMeta, type LocaleParams } from "@/lib/seo";
import { duration, priceLabel } from "@/lib/format";
import { getContent, t } from "@/server/content";
import { MaskImage, SplitLines, Stagger } from "@/components/motion/effects";
import { TLink } from "@/components/motion/Transition";
import Image from "next/image";

export const generateMetadata = pageMeta("services", "/services");

export default async function Services({ params }: LocaleParams) {
  const locale = await getLocale(params);
  const d = dict(locale), c = await getContent();
  const cats = c.categories.map((cat) => ({ ...cat, items: c.services.filter((s) => s.category_id === cat.id) })).filter((x) => x.items.length);
  const master = new Map(c.masters.map((m) => [m.id, t(m.name, locale)]));
  return (
    <>
      <header className="gutter pt-[calc(var(--header)+9vh)] pb-14 md:pb-20">
        <SplitLines as="h1" className="display-xl">{d.services.title}</SplitLines>
        <p className="lead mt-8 max-w-lg text-ivory/80 md:ml-auto">{d.services.lead}</p>
      </header>
      <nav aria-label={d.services.jump} className="no-scrollbar gutter sticky top-0 z-30 flex gap-6 overflow-x-auto border-y border-ivory/12 bg-black/92 backdrop-blur-md">
        {cats.map((x) => <a key={x.id} href={`#${x.id}`} className="py-4 whitespace-nowrap text-ivory/75 transition-colors hover:text-gold">{t(x.name, locale)}</a>)}
      </nav>
      {cats.map((cat, i) => {
        const light = i % 4 === 2;
        return (
          <section key={cat.id} id={cat.id} className={`py-20 md:py-28 ${light ? "bg-ivory text-black" : i % 4 === 0 ? "bg-black" : "bg-charcoal"}`}>
            <div className="gutter grid gap-10 lg:grid-cols-12 lg:gap-8">
              <div className={`lg:col-span-4 ${i % 2 ? "lg:order-2 lg:col-start-9" : ""}`}>
                <div className="lg:sticky lg:top-28">
                  <MaskImage src={cat.image} alt="" sizes="(max-width: 1024px) 90vw, 33vw" variant={i % 3 === 0 ? "arch" : i % 3 === 1 ? "side" : "up"} className="aspect-[4/5] max-lg:max-w-md" />
                </div>
              </div>
              <div className={`lg:col-span-7 ${i % 2 ? "lg:col-start-1 lg:row-start-1" : "lg:col-start-6"}`}>
                <SplitLines className="display-md">{t(cat.name, locale)}</SplitLines>
                <p className="lead mt-4 mb-10 max-w-lg opacity-75">{t(cat.description, locale)}</p>
                <Stagger as="ul">
                  {cat.items.map((s) => (
                    <li key={s.id} className="grid grid-cols-[5.5rem_1fr] gap-x-5 gap-y-4 border-t border-current/20 py-7 last:border-b sm:grid-cols-[7.5rem_1fr_auto] sm:gap-x-7">
                      <div className="framed framed-sm aspect-[4/5] self-start overflow-hidden"><Image src={s.image || cat.image} alt="" fill sizes="120px" className="object-cover" /></div>
                      <div>
                        <h3 className="text-[1.75rem] leading-[1.08]">{t(s.name, locale)}</h3>
                        <p className="mt-2 max-w-md opacity-75">{t(s.description, locale)}</p>
                        <p className="mt-3 text-sm opacity-75">{d.services.masters}: {s.masters.map((id) => master.get(id)).filter(Boolean).join(", ")}</p>
                      </div>
                      <div className="col-span-2 flex items-center justify-between gap-4 sm:col-span-1 sm:flex-col sm:items-end">
                        <p className="sm:text-right"><span className="block text-lg font-medium">{priceLabel(s, locale)}</span><span className="text-sm opacity-75">{duration(s.duration_min, locale)}</span></p>
                        <TLink href={`/${locale}/booking?service=${s.id}`} aria-label={`${d.common.book}: ${t(s.name, locale)}`} className="btn btn-line !min-h-11 !px-5 !py-2">{d.common.book}</TLink>
                      </div>
                    </li>
                  ))}
                </Stagger>
              </div>
            </div>
          </section>
        );
      })}
      <JsonLd data={crumbs(locale, [[d.nav.services, "/services"]])} />
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "ItemList",
        itemListElement: c.services.map((s, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "Service", name: t(s.name, locale), description: t(s.description, locale), provider: { "@id": `${site.url}/#salon` }, areaServed: "Алматы" } })),
      }} />
    </>
  );
}
