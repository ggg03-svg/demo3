"use client";
import Image from "next/image";
import { useEffect, useRef, type ElementType, type ReactNode } from "react";
import { finePointer, gsap, reduced, ScrollTrigger, SplitText, useGSAP } from "./gsap";

const start = "top 84%";

/** Headline revealed line by line from behind a mask. */
export function SplitLines({ as: Tag = "h2", className, children, delay = 0, id }: { as?: ElementType; className?: string; children: ReactNode; delay?: number; id?: string }) {
  const ref = useRef<HTMLElement>(null);
  useGSAP(() => {
    if (reduced()) return;
    const split = SplitText.create(ref.current, {
      type: "lines", mask: "lines", linesClass: "pb-[0.14em] -mb-[0.14em]", autoSplit: true,
      onSplit: (s) => gsap.from(s.lines, { yPercent: 112, stagger: 0.11, duration: 1.25, delay, scrollTrigger: { trigger: ref.current, start, once: true } }),
    });
    return () => split.revert();
  }, { scope: ref });
  return <Tag ref={ref} id={id} className={className}>{children}</Tag>;
}

/** Words light up as the reader scrolls through them. */
export function WordScrub({ children, className }: { children: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useGSAP(() => {
    if (reduced()) return;
    const split = SplitText.create(ref.current, { type: "words" });
    gsap.fromTo(split.words, { opacity: 0.14 }, { opacity: 1, stagger: 0.1, ease: "none", scrollTrigger: { trigger: ref.current, start: "top 78%", end: "bottom 48%", scrub: 0.6 } });
    return () => split.revert();
  }, { scope: ref });
  return <p ref={ref} className={className}>{children}</p>;
}

/** Quiet staggered entrance for lists: children fade up once. */
export function Stagger({ children, className, as: Tag = "div", y = 28, each = 0.07 }: { children: ReactNode; className?: string; as?: ElementType; y?: number; each?: number }) {
  const ref = useRef<HTMLElement>(null);
  useGSAP(() => {
    if (reduced() || !ref.current) return;
    const items = gsap.utils.toArray<HTMLElement>(ref.current.children);
    // clearProps gives hover transforms and sticky children back to CSS
    gsap.from(items, { y, opacity: 0, stagger: each, duration: 0.9, clearProps: "transform,opacity", scrollTrigger: { trigger: ref.current, start: "top 88%", once: true } });
  }, { scope: ref });
  return <Tag ref={ref} className={className}>{children}</Tag>;
}

type ImgProps = { src: string; alt: string; sizes: string; className?: string; priority?: boolean; variant?: "arch" | "up" | "side"; drift?: number };
/** Image opened by a mask, with a slow counter-move inside the frame. */
export function MaskImage({ src, alt, sizes, className = "", priority, variant = "up", drift = 8 }: ImgProps) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    if (reduced()) return;
    const img = ref.current!.querySelector("img");
    const from = { arch: "inset(100% 12% 0% 12% round 999px 999px 0px 0px)", up: "inset(100% 0% 0% 0%)", side: "inset(0% 100% 0% 0%)" }[variant];
    const to = variant === "arch" ? "inset(0% 0% 0% 0% round 999px 999px 0px 0px)" : "inset(0% 0% 0% 0%)";
    gsap.fromTo(ref.current, { clipPath: from }, { clipPath: to, duration: 1.5, ease: "power3.inOut", scrollTrigger: { trigger: ref.current!.parentElement, start: "top 80%", once: true } });
    if (drift) gsap.fromTo(img, { yPercent: -drift / 2, scale: 1 + drift / 90 }, { yPercent: drift / 2, ease: "none", scrollTrigger: { trigger: ref.current!.parentElement, start: "top bottom", end: "bottom top", scrub: true } });
  }, { scope: ref });
  return (
    <div className={`relative ${className}`}>
      <div ref={ref} className={`framed absolute inset-0 overflow-hidden ${variant === "arch" ? "rounded-t-full" : ""}`}>
        <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
      </div>
    </div>
  );
}

export function Parallax({ children, className, speed = 60 }: { children: ReactNode; className?: string; speed?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    gsap.matchMedia().add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(ref.current, { y: speed }, { y: -speed, ease: "none", scrollTrigger: { trigger: ref.current, start: "top bottom", end: "bottom top", scrub: 0.4 } });
    });
  }, { scope: ref });
  return <div ref={ref} className={className}>{children}</div>;
}

/** Leans toward the pointer. */
export function Magnetic({ children, className = "inline-block", strength = 0.28 }: { children: ReactNode; className?: string; strength?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !finePointer() || reduced()) return;
    const x = gsap.quickTo(el, "x", { duration: 0.7, ease: "power3" }), y = gsap.quickTo(el, "y", { duration: 0.7, ease: "power3" });
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      x((e.clientX - r.left - r.width / 2) * strength);
      y((e.clientY - r.top - r.height / 2) * strength);
    };
    const out = () => { x(0); y(0); };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", out);
    return () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", out); };
  }, [strength]);
  return <div ref={ref} className={className}>{children}</div>;
}

/** A thin ring trails the native cursor and opens into a label over [data-cursor]. */
export function Cursor() {
  const ring = useRef<HTMLDivElement>(null), label = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!finePointer() || reduced()) return;
    const el = ring.current!;
    const x = gsap.quickTo(el, "x", { duration: 0.45, ease: "power3" }), y = gsap.quickTo(el, "y", { duration: 0.45, ease: "power3" });
    let state = "";
    const move = (e: PointerEvent) => {
      x(e.clientX); y(e.clientY);
      const t = e.target as Element;
      const tag = t.closest?.("[data-cursor]")?.getAttribute("data-cursor") ?? (t.closest?.("a,button,select,label,summary") ? "·" : "");
      const next = t.closest?.("input,textarea,dialog") ? "hide" : tag;
      gsap.set(el, { autoAlpha: next === "hide" ? 0 : 1 });
      if (next === state) return;
      state = next;
      const big = next.length > 1 && next !== "hide";
      if (big) label.current!.textContent = next;
      gsap.to(el, { width: big ? 96 : next === "·" ? 54 : 30, height: big ? 96 : next === "·" ? 54 : 30, backgroundColor: big ? "#c5a46d" : "rgba(197,164,109,0)", duration: 0.45, overwrite: "auto" });
      gsap.to(label.current, { opacity: big ? 1 : 0, duration: 0.25 });
      x(e.clientX); y(e.clientY);
    };
    const leave = () => gsap.set(el, { autoAlpha: 0 });
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => { window.removeEventListener("pointermove", move); document.documentElement.removeEventListener("pointerleave", leave); };
  }, []);
  return (
    <div ref={ring} aria-hidden className="pointer-events-none invisible fixed top-0 left-0 z-[95] grid size-[30px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-gold">
      <span ref={label} className="text-sm font-medium text-black opacity-0" />
    </div>
  );
}

/** Scroll progress 0..1 of a section, written to a ref so 3D scenes can read it every frame without re-rendering. */
export function useProgress(range: { start: string; end: string }) {
  const section = useRef<HTMLElement>(null);
  const progress = useRef(0);
  useGSAP(() => {
    ScrollTrigger.create({ trigger: section.current, ...range, onUpdate: (s) => { progress.current = s.progress; }, onRefresh: (s) => { progress.current = s.progress; } });
  }, { scope: section });
  return { section, progress };
}
