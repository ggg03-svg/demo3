import { dict } from "@/i18n";
import { crumbs, getLocale, JsonLd, pageMeta, type LocaleParams } from "@/lib/seo";
import { years } from "@/lib/format";
import { getContent, t } from "@/server/content";
import { Parallax, SplitLines } from "@/components/motion/effects";
import { TLink } from "@/components/motion/Transition";
import { MasterPortrait } from "@/components/site/MasterPortrait";
import Image from "next/image";

export const generateMetadata = pageMeta("masters", "/masters");

export default async function Masters({ params }: LocaleParams) {
  const locale = await getLocale(params);
  const d = dict(locale), c = await getContent();
  const service = new Map(c.services.map((s) => [s.id, t(s.name, locale)]));
  return (
    <>
      <header className="gutter grid gap-8 pt-[calc(var(--header)+9vh)] pb-16 md:pb-24">
        <SplitLines as="h1" className="display-xl md:text-right">{d.masters.title}</SplitLines>
        <p className="lead max-w-md text-ivory/80">{d.masters.lead}</p>
      </header>
      <div className="gutter grid gap-24 pb-32 md:gap-36">
        {c.masters.map((m, i) => {
          const works = c.works.filter((w) => w.master_id === m.id).slice(0, 3), name = t(m.name, locale);
          return (
            <article key={m.id} className="grid items-end gap-8 md:grid-cols-12 md:gap-10">
              <Parallax speed={34} className={`md:col-span-5 ${i % 2 ? "md:order-2 md:col-start-8" : ""}`}>
                <TLink href={`/${locale}/masters/${m.id}`} data-cursor={d.common.view} className="arch framed block aspect-[4/5]" aria-label={name}>
                  <MasterPortrait master={m} works={c.works} locale={locale} sizes="(max-width: 768px) 92vw, 42vw" priority={i === 0} />
                </TLink>
              </Parallax>
              <div className={`md:col-span-6 md:pb-10 ${i % 2 ? "md:col-start-1 md:row-start-1" : ""}`}>
                <SplitLines className="display-md">{name}</SplitLines>
                <p className="lead mt-3 text-gold">{t(m.role, locale)}, {years(m.experience_years, locale)}</p>
                <p className="mt-5 max-w-lg text-ivory/80">{t(m.bio, locale)}</p>
                <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-1 text-ivory/70">{m.services.slice(0, 5).map((s) => <li key={s}>{service.get(s)}</li>)}</ul>
                {works.length > 0 && <div className="mt-7 flex gap-2">{works.map((w) => <TLink key={w.id} href={`/${locale}/portfolio?work=${w.id}`} aria-label={t(w.title, locale)} className="framed framed-sm block h-28 w-22 overflow-hidden"><Image src={w.image} alt="" fill sizes="90px" className="object-cover transition-transform duration-1000 ease-silk hover:scale-110" /></TLink>)}</div>}
                <div className="mt-8 flex flex-wrap items-center gap-6">
                  <TLink href={`/${locale}/booking?master=${m.id}`} className="btn btn-gold">{d.masters.bookTo}</TLink>
                  <TLink href={`/${locale}/masters/${m.id}`} className="link" aria-label={`${d.common.more}: ${name}`}>{d.common.more}</TLink>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      <JsonLd data={crumbs(locale, [[d.nav.masters, "/masters"]])} />
    </>
  );
}
