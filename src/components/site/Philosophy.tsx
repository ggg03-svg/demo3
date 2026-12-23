"use client";
import { gsap, useGSAP } from "@/components/motion/gsap";
import { useProgress } from "@/components/motion/effects";
import { Stage } from "@/components/three/Stage";

/** Three thoughts replace one another while the flower opens behind them. */
export function Philosophy({ title, lines }: { title: string; lines: string[] }) {
  const { section, progress } = useProgress({ start: "top top", end: "bottom bottom" });
  useGSAP(() => {
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: section.current, start: "top top", end: "bottom bottom", scrub: 0.5 }, defaults: { ease: "power1.inOut", duration: 1 } });
      const items = gsap.utils.toArray<HTMLElement>("[data-line]");
      gsap.set(items.slice(1), { opacity: 0, y: 60 });
      items.forEach((el, i) => {
        if (i) tl.to(el, { opacity: 1, y: 0 });
        tl.to({}, { duration: 0.9 });
        if (i < items.length - 1) tl.to(el, { opacity: 0, y: -60 });
      });
    });
  }, { scope: section });
  return (
    <section ref={section} className="relative h-[280vh] bg-black motion-reduce:h-auto">
      <div className="sticky top-0 flex h-svh flex-col items-center justify-between overflow-hidden py-[14vh] text-center motion-reduce:static">
        <Stage scene="flower" progress={progress} className="absolute inset-0 opacity-80" />
        <h2 className="relative text-2xl text-gold">{title}</h2>
        <div className="gutter relative grid w-full [text-shadow:0_2px_30px_#101010,0_0_80px_#101010]">
          {lines.map((l) => <p key={l} data-line className="serif display-lg mx-auto max-w-[15ch] text-balance [grid-area:1/1] motion-reduce:[grid-area:auto]">{l}</p>)}
        </div>
      </div>
    </section>
  );
}
