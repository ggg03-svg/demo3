"use client";
import { site, type Locale } from "@/config/site";
import type { Dictionary } from "@/i18n";
import { Magnetic, useProgress } from "@/components/motion/effects";
import { gsap, useGSAP } from "@/components/motion/gsap";
import { TLink } from "@/components/motion/Transition";
import { DotField } from "@/components/site/DotField";
import { Stage } from "@/components/three/Stage";

/**
 * The sculpture hangs between the two halves of the headline: the first line sits behind it, the second in front.
 * Scrolling pushes the camera through the open loop.
 */
export function Hero({ locale, d }: { locale: Locale; d: Dictionary["hero"] }) {
  const { section, progress } = useProgress({ start: "top top", end: "bottom bottom" });
  useGSAP(() => {
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
      const tl = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: section.current, start: "top top", end: "bottom bottom", scrub: 0.5 } });
      const slide = innerWidth >= 768 ? 1 : 0;
      tl.to("[data-l1]", { xPercent: -28 * slide, opacity: 0, duration: 0.55 }, 0.06)
        .to("[data-l2]", { xPercent: 22 * slide, opacity: 0, duration: 0.55 }, 0.06)
        .to("[data-ui]", { opacity: 0, y: -40, duration: 0.3 }, 0.03)
        .to("[data-dark]", { opacity: 1, duration: 0.22 }, 0.78);
    });
  }, { scope: section });
  const [a, b] = site.hero.title;
  return (
    <section ref={section} className="relative h-[185svh] motion-reduce:h-svh">
      <div className="sticky top-0 h-svh min-h-[34rem] overflow-hidden bg-[radial-gradient(90%_75%_at_64%_44%,#30261c_0%,#1a1512_44%,#101010_78%)]">
        <DotField className="absolute inset-0" />
        <h1 className="sr-only">{a} {b}</h1>
        <div aria-hidden className="contents">
          <span data-l1 className="serif display-xl gutter absolute top-[calc(var(--header)+42svh)] left-0 z-0 whitespace-nowrap text-ivory md:landscape:top-[calc(var(--header)+7svh)]">
            <span className="line-mask" style={{ "--d": ".15s" } as React.CSSProperties}><span>{a}</span></span>
          </span>
          <span data-l2 className="serif display-xl gutter absolute top-[calc(var(--header)+42svh+0.86em)] right-0 z-20 whitespace-nowrap text-ivory md:landscape:top-auto md:landscape:bottom-[15svh]">
            <span className="line-mask" style={{ "--d": ".38s" } as React.CSSProperties}><span>{b}</span></span>
          </span>
        </div>
        <Stage scene="sculpture" progress={progress} eager className="absolute inset-0 z-10" />
        <div data-ui className="gutter absolute inset-x-0 bottom-7 z-30 md:bottom-[7svh]">
          <div className="veil max-w-[27rem]" style={{ "--d": ".9s" } as React.CSSProperties}>
            <p className="lead mb-6 text-ivory/85">{d.sub}</p>
            <div className="flex flex-wrap gap-3">
              <Magnetic className="max-sm:flex-1"><TLink href={`/${locale}/booking`} className="btn btn-gold w-full whitespace-nowrap uppercase tracking-[0.03em] max-sm:!px-4 max-sm:text-[0.82rem]">{site.hero.bookCta[locale]}</TLink></Magnetic>
              <Magnetic className="max-sm:flex-1"><TLink href={`/${locale}/services`} className="btn btn-line w-full whitespace-nowrap uppercase tracking-[0.03em] max-sm:!px-4 max-sm:text-[0.82rem]">{site.hero.servicesCta[locale]}</TLink></Magnetic>
            </div>
          </div>
        </div>
        <div data-dark className="pointer-events-none absolute inset-0 z-40 bg-black opacity-0" />
      </div>
    </section>
  );
}
