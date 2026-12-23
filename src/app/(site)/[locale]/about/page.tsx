import Image from "next/image";
import { dict } from "@/i18n";
import { crumbs, getLocale, JsonLd, pageMeta, type LocaleParams } from "@/lib/seo";
import { getContent, t } from "@/server/content";
import { MaskImage, Parallax, SplitLines, Stagger, WordScrub } from "@/components/motion/effects";
import { TLink } from "@/components/motion/Transition";
import { MasterPortrait } from "@/components/site/MasterPortrait";
import { Philosophy } from "@/components/site/Philosophy";

export const generateMetadata = pageMeta("about", "/about");

export default async function About({ params }: LocaleParams) {
  const locale = await getLocale(params);
  const d = dict(locale), a = d.about, c = await getContent();
  return (
    <>
      <header className="relative flex min-h-svh items-end overflow-hidden">
        <div className="framed absolute inset-x-3 top-(--header) bottom-3 overflow-hidden md:inset-x-5 md:bottom-5">
          <Image src="/images/salon-wide.webp" alt="" fill priority sizes="100vw" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/35 to-black/30" />
        </div>
        <div className="gutter relative w-full pb-16 md:pb-20">
          <SplitLines as="h1" className="display-xl">{a.title}</SplitLines>
          <p className="lead mt-6 max-w-md">{a.lead}</p>
        </div>
      </header>

      <section className="gutter grid gap-12 py-24 md:grid-cols-12 md:py-40">
        <Parallax speed={50} className="md:col-span-4"><MaskImage src="/images/salon-lounge.webp" alt={a.render} sizes="(max-width: 768px) 90vw, 33vw" variant="arch" className="aspect-[3/4]" /></Parallax>
        <div className="self-center md:col-span-6 md:col-start-6">
          <SplitLines className="display-md mb-8">{a.storyTitle}</SplitLines>
          <p className="lead max-w-xl text-ivory/85">{a.story}</p>
        </div>
      </section>

      <section className="bg-ivory py-28 text-black md:py-44">
        <div className="gutter">
          <h2 className="mb-8 text-2xl text-gold-deep">{a.missionTitle}</h2>
          <WordScrub className="serif display-md max-w-[22ch]">{a.mission}</WordScrub>
        </div>
      </section>

      <Philosophy title={a.philosophyTitle} lines={a.philosophy} />

      <section className="bg-charcoal py-24 md:py-36">
        <div className="gutter grid gap-8 md:grid-cols-12 md:gap-6">
          <div className="md:col-span-5"><SplitLines className="display-lg">{a.interiorTitle}</SplitLines><p className="lead mt-7 text-ivory/80">{a.interior}</p><p className="mt-5 text-sm text-muted">{a.render}</p></div>
          <MaskImage src="/images/salon-chair.webp" alt={a.render} sizes="(max-width: 768px) 92vw, 58vw" variant="side" className="aspect-[3/2] md:col-span-7" />
          <MaskImage src="/images/salon-mirror.webp" alt={a.render} sizes="(max-width: 768px) 92vw, 33vw" className="aspect-[4/5] md:col-span-4 md:col-start-2 md:-mt-10" />
          <Parallax speed={40} className="self-end md:col-span-5 md:col-start-8"><MaskImage src="/images/products.webp" alt="" sizes="(max-width: 768px) 92vw, 42vw" variant="side" className="aspect-[3/2]" /></Parallax>
        </div>
      </section>

      <section className="py-24 md:py-36">
        <div className="gutter mb-12 grid gap-6 md:grid-cols-2"><SplitLines className="display-lg">{a.teamTitle}</SplitLines><p className="lead self-end text-ivory/80">{a.team}</p></div>
        <Stagger className="grid grid-cols-2 gap-2 px-2 sm:grid-cols-3 lg:grid-cols-6">
          {c.masters.map((m) => (
            <TLink key={m.id} href={`/${locale}/masters/${m.id}`} className="framed group block aspect-[3/5] overflow-hidden">
              <MasterPortrait master={m} works={c.works} locale={locale} sizes="(max-width: 640px) 50vw, 17vw" />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-black/0 p-4 pt-14"><span className="serif block text-xl leading-tight">{t(m.name, locale)}</span><span className="text-sm text-ivory/80">{t(m.role, locale)}</span></span>
            </TLink>
          ))}
        </Stagger>
      </section>

      <section className="bg-graphite py-24 md:py-32">
        <div className="gutter grid gap-10 md:grid-cols-2">
          <SplitLines className="display-md max-w-[12ch]">{a.valuesTitle}</SplitLines>
          <div>
            <Stagger as="ul">{a.values.map((v) => <li key={v} className="serif display-sm border-t border-ivory/20 py-6 last:border-b">{v}</li>)}</Stagger>
            <TLink href={`/${locale}/booking`} className="btn btn-gold mt-10">{d.common.book}</TLink>
          </div>
        </div>
      </section>
      <JsonLd data={crumbs(locale, [[d.nav.about, "/about"]])} />
    </>
  );
}
