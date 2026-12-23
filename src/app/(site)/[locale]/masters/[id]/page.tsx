import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { dict } from "@/i18n";
import { crumbs, getLocale, JsonLd, meta } from "@/lib/seo";
import { duration, priceLabel, years } from "@/lib/format";
import { getContent, t } from "@/server/content";
import { MaskImage, SplitLines, Stagger } from "@/components/motion/effects";
import { TLink } from "@/components/motion/Transition";
import { MasterPortrait } from "@/components/site/MasterPortrait";

type P = { params: Promise<{ locale: string; id: string }> };
export const generateStaticParams = async () => (await getContent()).masters.map((m) => ({ id: m.id }));

async function load(params: P["params"]) {
  const locale = await getLocale(params), { id } = await params, c = await getContent();
  const m = c.masters.find((x) => x.id === id);
  if (!m) notFound();
  return { locale, c, m, d: dict(locale) };
}
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, m } = await load(params);
  return meta(locale, `/masters/${m.id}`, `${t(m.name, locale)}: ${t(m.role, locale).toLowerCase()}, Алматы`, t(m.bio, locale), m.photo || undefined);
}

export default async function MasterPage({ params }: P) {
  const { locale, c, m, d } = await load(params);
  const works = c.works.filter((w) => w.master_id === m.id), services = c.services.filter((s) => m.services.includes(s.id));
  const next = c.masters[(c.masters.indexOf(m) + 1) % c.masters.length], name = t(m.name, locale);
  return (
    <>
      <header className="relative grid min-h-svh md:grid-cols-2">
        <div className="relative min-h-[62svh] md:min-h-0"><div className="framed !absolute inset-x-3 top-(--header) bottom-3 overflow-hidden md:inset-x-5 md:bottom-5"><MasterPortrait master={m} works={c.works} locale={locale} sizes="(max-width: 768px) 100vw, 50vw" priority big /></div></div>
        <div className="gutter flex flex-col justify-end gap-6 py-12 md:pt-32 md:pb-16">
          <SplitLines as="h1" className="display-lg">{name}</SplitLines>
          <p className="lead text-gold">{t(m.role, locale)}</p>
          <p className="lead max-w-lg text-ivory/85">{t(m.bio, locale)}</p>
          <p className="text-ivory/70">{d.masters.exp}: {years(m.experience_years, locale)}{!m.photo && <span className="block text-sm text-muted">{d.masters.noPhoto}</span>}</p>
          <div><TLink href={`/${locale}/booking?master=${m.id}`} className="btn btn-gold">{d.masters.bookTo}</TLink></div>
        </div>
      </header>
      <section className="bg-ivory py-20 text-black md:py-28">
        <div className="gutter grid gap-10 md:grid-cols-[1fr_1.7fr]">
          <SplitLines className="display-md">{d.masters.services}</SplitLines>
          <Stagger as="ul">
            {services.map((s) => (
              <li key={s.id} className="border-t border-black/20 last:border-b">
                <TLink href={`/${locale}/booking?service=${s.id}&master=${m.id}`} className="group grid grid-cols-[1fr_auto] items-baseline gap-x-6 py-5 sm:grid-cols-[1fr_7rem_auto]">
                  <span className="serif text-2xl transition-transform duration-500 ease-silk group-hover:translate-x-2">{t(s.name, locale)}</span>
                  <span className="text-black/70 max-sm:row-start-2">{duration(s.duration_min, locale)}</span>
                  <span className="text-lg">{priceLabel(s, locale)}</span>
                </TLink>
              </li>
            ))}
          </Stagger>
        </div>
      </section>
      {works.length > 0 && (
        <section className="gutter py-20 md:py-28">
          <SplitLines className="display-md mb-12">{d.masters.works}</SplitLines>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-6 md:gap-5">
            {works.map((w, i) => (
              <TLink key={w.id} href={`/${locale}/portfolio?work=${w.id}`} data-cursor={d.common.view} className={i % 4 === 0 || i % 4 === 3 ? "md:col-span-2" : "md:col-span-2 md:mt-20"}>
                <MaskImage src={w.image} alt={t(w.title, locale)} sizes="(max-width: 768px) 48vw, 32vw" variant={i % 2 ? "side" : "up"} className="aspect-[4/5]" />
                <p className="serif mt-3 text-xl">{t(w.title, locale)}</p>
              </TLink>
            ))}
          </div>
        </section>
      )}
      <TLink href={`/${locale}/masters/${next.id}`} className="group block border-t border-ivory/15 bg-charcoal">
        <span className="gutter flex items-center justify-between gap-6 py-14 md:py-20">
          <span className="serif display-md transition-transform duration-700 ease-silk group-hover:translate-x-4">{t(next.name, locale)}</span>
          <span aria-hidden className="serif text-5xl text-gold transition-transform duration-700 ease-silk group-hover:translate-x-3">→</span>
        </span>
      </TLink>
      <JsonLd data={crumbs(locale, [[d.nav.masters, "/masters"], [name, `/masters/${m.id}`]])} />
    </>
  );
}
