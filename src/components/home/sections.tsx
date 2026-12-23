"use client";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { site, type Locale } from "@/config/site";
import type { Dictionary } from "@/i18n";
import { duration, priceLabel, years } from "@/lib/format";
import type { Category, Master, Review, Service, Work } from "@/server/content";
import { t } from "@/server/l10n";
import { finePointer, gsap, reduced, useGSAP } from "@/components/motion/gsap";
import { Magnetic, SplitLines, Stagger, useProgress, WordScrub } from "@/components/motion/effects";
import { TLink } from "@/components/motion/Transition";
import { MasterPortrait } from "@/components/site/MasterPortrait";
import { Stage } from "@/components/three/Stage";

type Base = { locale: Locale; d: Dictionary };

/** About: the flower opens while the manifesto is being read. */
export function Manifesto({ locale, d }: Base) {
  const { section, progress } = useProgress({ start: "top 70%", end: "bottom 90%" });
  return (
    <section ref={section} id="about" className="relative md:h-[190vh]">
      <div className="top-0 grid items-center md:sticky md:h-svh md:grid-cols-12">
        <Stage scene="flower" progress={progress} className="h-[88vw] md:absolute md:inset-y-0 md:left-0 md:h-auto md:w-[56%]" />
        <div className="gutter relative pb-24 md:col-span-6 md:col-start-7 md:pb-0 md:pl-0">
          <WordScrub className="serif text-[clamp(2rem,3.7vw,4.1rem)] leading-[1.12] tracking-[-0.015em]">{d.home.manifesto}</WordScrub>
          <TLink href={`/${locale}/about`} className="link mt-10 inline-block text-gold">{d.home.manifestoMore}</TLink>
        </div>
      </div>
    </section>
  );
}

/** Services: a type-only index on ivory; an arched picture follows the pointer. */
export function ServicesIndex({ locale, d, categories }: Base & { categories: Category[] }) {
  const box = useRef<HTMLDivElement>(null), pic = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current!;
    if (!finePointer()) return;
    const x = gsap.quickTo(pic.current, "x", { duration: 0.8, ease: "power3" }), y = gsap.quickTo(pic.current, "y", { duration: 0.8, ease: "power3" }), r = gsap.quickTo(pic.current, "rotation", { duration: 0.8 });
    let last = 0;
    const move = (e: PointerEvent) => {
      const b = el.getBoundingClientRect();
      x(e.clientX - b.left); y(e.clientY - b.top);
      if (!reduced()) r(gsap.utils.clamp(-9, 9, (e.clientX - last) * 0.6));
      last = e.clientX;
    };
    el.addEventListener("pointermove", move);
    return () => el.removeEventListener("pointermove", move);
  }, []);
  return (
    <section className="relative z-10 bg-ivory py-24 text-black md:py-36">
      <div className="gutter">
        <SplitLines className="display-lg max-w-[11ch]">{d.home.servicesTitle}</SplitLines>
        <div ref={box} className="relative mt-14 md:mt-20" onPointerLeave={() => setActive(null)}>
          <Stagger as="ul" y={36} each={0.05}>
            {categories.map((c, i) => (
              <li key={c.id} className="border-t border-black/20 last:border-b">
                <TLink href={`/${locale}/services#${c.id}`} onPointerEnter={() => setActive(i)} onFocus={() => setActive(null)}
                  className={`group grid grid-cols-[4.2rem_1fr] items-center gap-x-5 py-3.5 transition-opacity duration-500 md:grid-cols-[1.25fr_1fr] md:py-5 ${active !== null && active !== i ? "md:opacity-35" : ""}`}>
                  <span className="framed framed-sm block aspect-[4/5] w-[4.2rem] overflow-hidden rounded-t-full md:hidden"><Image src={c.image} alt="" fill sizes="80px" className="object-cover" /></span>
                  <span className="serif col-start-2 text-[clamp(1.6rem,3.5vw,3.5rem)] leading-[1.02] transition-transform duration-700 ease-silk md:col-start-1 md:group-hover:translate-x-5">{t(c.name, locale)}</span>
                  <span className="hidden max-w-sm text-black/70 md:block md:justify-self-end md:text-right">{t(c.description, locale)}</span>
                </TLink>
              </li>
            ))}
          </Stagger>
          <div ref={pic} aria-hidden className="pointer-events-none absolute top-0 left-0 z-10 hidden md:block">
            <div className={`arch framed -mt-44 -ml-36 h-88 w-72 transition-[opacity,scale] duration-500 ease-silk ${active === null ? "scale-75 opacity-0" : ""}`}>
              {categories.map((c, i) => <Image key={c.id} src={c.image} alt="" fill sizes="288px" loading="lazy" className={`object-cover transition-opacity duration-500 ${i === active ? "" : "opacity-0"}`} />)}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Popular: vertical scroll drives a horizontal gallery on desktop, native swipe on phones. */
export function Popular({ locale, d, services }: Base & { services: Service[] }) {
  const section = useRef<HTMLElement>(null), track = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    gsap.matchMedia().add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
      const el = section.current!, tr = track.current!;
      const dist = () => Math.max(0, tr.scrollWidth - innerWidth);
      const size = () => { el.style.height = `${innerHeight + dist()}px`; };
      size();
      gsap.to(tr, { x: () => -dist(), ease: "none", scrollTrigger: { trigger: el, start: "top top", end: "bottom bottom", scrub: 0.5, invalidateOnRefresh: true, onRefreshInit: size } });
      return () => { el.style.height = ""; };
    });
  }, { scope: section });
  return (
    <section ref={section} className="relative bg-black">
      <div className="overflow-hidden py-24 lg:sticky lg:top-0 lg:flex lg:h-svh lg:items-center lg:py-0">
        <div ref={track} className="gutter no-scrollbar flex snap-x snap-mandatory scroll-px-(--gutter) items-stretch gap-4 overflow-x-auto max-lg:flex-wrap max-lg:!flex-nowrap lg:w-max lg:snap-none lg:gap-7 lg:overflow-visible">
          <div className="flex w-[56vw] shrink-0 snap-start flex-col justify-between gap-8 sm:w-80 lg:w-[25rem] lg:pt-[8vh] lg:pr-8 lg:pb-3">
            <SplitLines className="display-md">{d.home.popularTitle}</SplitLines>
            <div><p className="mb-5 max-w-xs text-muted">{d.home.popularText}</p><TLink href={`/${locale}/prices`} className="link text-gold">{d.prices.title}</TLink></div>
          </div>
          {services.map((s, i) => (
            <article key={s.id} className={`group relative w-[74vw] shrink-0 snap-start sm:w-80 lg:w-[21rem] ${i % 2 ? "lg:pt-[11vh]" : "lg:pt-[3vh]"}`}>
              <TLink href={`/${locale}/booking?service=${s.id}`} data-cursor={d.common.book} className="block">
                <div className="framed aspect-[4/5] overflow-hidden bg-graphite">
                  <Image src={s.image} alt="" fill sizes="(max-width: 640px) 74vw, 340px" className="object-cover transition-transform duration-[1.4s] ease-silk group-hover:scale-[1.07]" />
                </div>
                <h3 className="mt-5 text-[1.75rem] leading-[1.08]">{t(s.name, locale)}</h3>
                <p className="mt-2 flex justify-between gap-4 text-ivory/75"><span>{priceLabel(s, locale)}</span><span>{duration(s.duration_min, locale)}</span></p>
              </TLink>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Why us: every reason is tied to one of the Blender objects; choosing it brings the object forward. */
export function Why({ d }: { d: Dictionary }) {
  const [active, setActive] = useState(0);
  const items = d.home.why;
  return (
    <section className="relative overflow-hidden bg-[radial-gradient(70%_70%_at_72%_50%,#33291f,#1b1714_60%,#101010)] py-24 md:py-32">
      <div className="gutter grid items-center gap-x-10 gap-y-4 lg:grid-cols-2">
        <div className="lg:order-2"><Stage scene="cosmetics" active={active} className="h-[96vw] max-h-[42rem] lg:h-[86vh] lg:max-h-none" /></div>
        <div>
          <SplitLines className="display-md mb-10 max-w-[12ch]">{d.home.whyTitle}</SplitLines>
          <div>
            {items.map((w, i) => (
              <div key={w.title} className="border-t border-ivory/18 last:border-b">
                <h3>
                  <button type="button" aria-expanded={i === active} onClick={() => setActive(i)} onPointerEnter={(e) => e.pointerType === "mouse" && setActive(i)}
                    className={`display-sm w-full py-4 text-left transition-colors duration-500 ${i === active ? "text-gold" : "text-ivory/70 hover:text-ivory"}`}>{w.title}</button>
                </h3>
                <div className={`grid transition-[grid-template-rows,opacity] duration-600 ease-silk ${i === active ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0"}`} inert={i !== active}>
                  <p className="overflow-hidden"><span className="block max-w-md pb-5 text-ivory/80">{w.text}</span></p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Masters: tall panels that open under the pointer. */
export function MastersRow({ locale, d, masters, works }: Base & { masters: Master[]; works: Work[] }) {
  return (
    <section className="bg-black py-24 md:py-36">
      <div className="gutter mb-12 flex flex-wrap items-end justify-between gap-6">
        <SplitLines className="display-lg max-w-[10ch]">{d.home.mastersTitle}</SplitLines>
        <TLink href={`/${locale}/masters`} className="link text-gold">{d.masters.all}</TLink>
      </div>
      <Stagger className="no-scrollbar gutter flex snap-x scroll-px-(--gutter) gap-3 overflow-x-auto md:h-[74vh] md:max-h-[44rem] md:gap-2 md:overflow-hidden" each={0.09} y={60}>
        {masters.map((m) => (
          <TLink key={m.id} href={`/${locale}/masters/${m.id}`} className="framed group h-[26rem] w-[68vw] shrink-0 snap-start overflow-hidden sm:w-72 md:h-full md:w-0 md:shrink md:grow md:basis-0 md:transition-[flex-grow] md:duration-700 md:ease-silk md:hover:grow-[2.6] md:focus-visible:grow-[2.6]">
            <MasterPortrait master={m} works={works} locale={locale} sizes="(max-width: 768px) 70vw, 40vw" />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-black/0 p-5 pt-24">
              <h3 className="text-[1.7rem] leading-[1.05]">{t(m.name, locale)}</h3>
              <p className="mt-1.5 text-sm text-ivory/80">{t(m.role, locale)}, {years(m.experience_years, locale)}</p>
            </div>
          </TLink>
        ))}
      </Stagger>
    </section>
  );
}

/** Atmosphere: the salon is first seen through one of its arched mirrors, which widens to full screen. */
export function Atmosphere({ d }: { d: Dictionary }) {
  const section = useRef<HTMLElement>(null);
  useGSAP(() => {
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
      const narrow = innerWidth < 768;
      gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: section.current, start: "top top", end: "bottom bottom", scrub: 0.5 } })
        .fromTo("[data-frame]", { clipPath: narrow ? "inset(16% 14% 10% 14% round 500px 500px 0px 0px)" : "inset(12% 36% 8% 36% round 600px 600px 0px 0px)" }, { clipPath: "inset(0% 0% 0% 0% round 0px 0px 0px 0px)", duration: 0.62 })
        .fromTo("[data-frame] img", { scale: 1.28 }, { scale: 1, duration: 1 }, 0)
        .fromTo("[data-copy]", { opacity: 0, y: 50 }, { opacity: 1, y: 0, duration: 0.22 }, 0.62);
    });
  }, { scope: section });
  return (
    <section ref={section} className="relative h-[230vh] bg-black motion-reduce:h-svh">
      <div className="sticky top-0 h-svh overflow-hidden">
        <div data-frame className="framed absolute inset-3 overflow-hidden md:inset-5"><Image src="/images/salon-wide.webp" alt={d.about.render} fill sizes="100vw" className="object-cover" /></div>
        <div data-copy className="gutter absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/70 to-black/0 pt-40 pb-24 md:pb-14">
          <h2 className="display-lg max-w-[12ch]">{d.home.atmosphereTitle}</h2>
          <p className="lead mt-5 max-w-xl text-ivory/85">{d.home.atmosphereText}</p>
        </div>
      </div>
    </section>
  );
}

/** Reviews: one voice at a time. */
export function Reviews({ locale, d, reviews }: Base & { reviews: Review[] }) {
  const [i, setI] = useState(0);
  const still = useReducedMotion();
  if (!reviews.length) return null;
  const r = reviews[i], step = (n: number) => setI((i + n + reviews.length) % reviews.length);
  return (
    <section className="bg-graphite py-24 md:py-36">
      <div className="gutter mx-auto max-w-6xl">
        <h2 className="mb-10 text-2xl text-gold">{d.home.reviewsTitle}</h2>
        <div className="min-h-[19rem] md:min-h-[17rem]" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            <motion.figure key={r.id} initial={{ opacity: 0, filter: still ? "none" : "blur(8px)" }} animate={{ opacity: 1, filter: still ? "none" : "blur(0px)" }} exit={{ opacity: 0, filter: still ? "none" : "blur(8px)" }} transition={{ duration: still ? 0 : 0.5 }}>
              <blockquote className="serif text-[clamp(1.75rem,3.5vw,3.4rem)] leading-[1.14]">{t(r.body, locale)}</blockquote>
              <figcaption className="mt-7 text-ivory/75">{r.author}{t(r.service, locale) && `, ${t(r.service, locale)}`}</figcaption>
            </motion.figure>
          </AnimatePresence>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-6">
          <div className="flex gap-2">
            <button type="button" onClick={() => step(-1)} aria-label={d.common.prev} className="btn btn-line size-13 !p-0">←</button>
            <button type="button" onClick={() => step(1)} aria-label={d.common.nextOne} className="btn btn-line size-13 !p-0">→</button>
          </div>
          {r.is_demo && <p className="max-w-sm text-sm text-muted">{d.home.reviewsDemo}</p>}
        </div>
      </div>
    </section>
  );
}

export type Post = { id: string; image: string; url: string; alt: string };
/** Instagram: a slow film strip that stops when you reach for it. */
export function InstagramStrip({ d, posts }: { d: Dictionary; posts: Post[] }) {
  const items = [...posts, ...posts];
  return (
    <section className="overflow-hidden bg-black py-20 md:py-28">
      <div className="gutter mb-9 flex flex-wrap items-baseline justify-between gap-4">
        <SplitLines className="display-sm">{d.home.instagramTitle}</SplitLines>
        {site.contacts.instagram && <a href={`https://www.instagram.com/${site.contacts.instagram}`} target="_blank" rel="noopener" className="link text-gold">@{site.contacts.instagram}</a>}
      </div>
      <div className="marquee flex w-max motion-reduce:w-auto motion-reduce:overflow-x-auto">
        {items.map((p, i) => (
          <a key={i} href={p.url} target="_blank" rel="noopener" aria-label={p.alt || "Instagram"} aria-hidden={i >= posts.length || undefined} tabIndex={i >= posts.length ? -1 : undefined}
            className="framed group mr-2 block size-[46vw] shrink-0 overflow-hidden sm:size-64 lg:size-76">
            <Image src={p.image} alt="" fill sizes="304px" className="object-cover transition-[scale,filter] duration-1000 ease-silk group-hover:scale-105 group-hover:brightness-110" />
          </a>
        ))}
      </div>
    </section>
  );
}

export function CallToAction({ locale, d }: Base) {
  const ref = useRef<HTMLElement>(null);
  useGSAP(() => {
    if (reduced()) return;
    gsap.fromTo("[data-bg]", { yPercent: -10, scale: 1.22 }, { yPercent: 10, ease: "none", scrollTrigger: { trigger: ref.current, start: "top bottom", end: "bottom top", scrub: true } });
  }, { scope: ref });
  return (
    <section ref={ref} className="relative overflow-hidden">
      <div className="framed absolute inset-3 overflow-hidden md:inset-5"><div data-bg className="absolute inset-0"><Image src="/images/hair-wide.webp" alt="" fill sizes="100vw" className="object-cover brightness-[.55]" /></div></div>
      <div className="gutter relative flex min-h-[86svh] flex-col items-center justify-center py-28 text-center">
        <SplitLines className="display-lg max-w-[13ch]">{d.home.ctaTitle}</SplitLines>
        <p className="lead mt-7 max-w-md text-ivory/90">{d.home.ctaText}</p>
        <Magnetic className="mt-10" strength={0.4}><TLink href={`/${locale}/booking`} className="btn btn-gold min-h-16 !px-12 text-lg">{d.common.book}</TLink></Magnetic>
      </div>
    </section>
  );
}
