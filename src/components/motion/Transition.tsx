"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, type ComponentProps, type ReactNode } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { gsap, reduced, ScrollTrigger } from "./gsap";

type Ctx = { go: (href: string) => void; lock: (on: boolean) => void };
const TransitionContext = createContext<Ctx>({ go: () => {}, lock: () => {} });
export const useTransition = () => useContext(TransitionContext);

type Scene = "fade" | "arch" | "image" | "title" | "shutters";
/** Each destination has its own way of arriving. */
const sceneFor = (path: string): Scene => {
  const p = path.split("/")[2] ?? "";
  if (p === "services" || p === "prices") return "arch";
  if (p === "portfolio") return "image";
  if (p === "masters" || p === "contacts") return "title";
  if (p === "about") return "shutters";
  return "fade";
};

export function TransitionProvider({ children, titles }: { children: ReactNode; titles: Record<string, string> }) {
  const router = useRouter();
  const path = usePathname();
  const main = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const lenis = useRef<Lenis | null>(null);
  const leaving = useRef<Scene | null>(null);
  const failsafe = useRef<ReturnType<typeof setTimeout>>(undefined);
  const first = useRef(true);

  useEffect(() => {
    if (reduced()) return;
    const l = new Lenis({ lerp: 0.105, anchors: { offset: -90 } });
    lenis.current = l;
    l.on("scroll", ScrollTrigger.update);
    const tick = (t: number) => l.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      l.destroy();
      lenis.current = null;
    };
  }, []);

  const lock = useCallback((on: boolean) => {
    if (on) lenis.current?.stop();
    else lenis.current?.start();
    document.documentElement.style.overflow = on ? "hidden" : "";
  }, []);

  const q = (s: string) => layer.current!.querySelectorAll<HTMLElement>(s);

  const enter = useCallback((scene: Scene) => {
    clearTimeout(failsafe.current);
    leaving.current = null;
    const page = main.current!;
    const tl = gsap.timeline({
      defaults: { duration: 0.85, ease: "power3.inOut" },
      onComplete: () => {
        gsap.set(page, { clearProps: "all" });
        gsap.set([layer.current, ...q("[data-l]")], { clearProps: "all" });
        ScrollTrigger.refresh();
      },
    });
    gsap.set(page, { clearProps: "all" });
    if (scene === "arch") tl.to(q("[data-l=arch]"), { yPercent: -112, borderRadius: "0 0 50% 50% / 0 0 30% 30%" }).from(page, { y: 90 }, 0);
    else if (scene === "image") tl.to(q("[data-l=image]"), { clipPath: "inset(0% 0% 100% 0%)" }).to(q("[data-l=image] img"), { scale: 1.12 }, 0);
    else if (scene === "title") tl.to(q("[data-l=title] span"), { yPercent: -115, duration: 0.5, ease: "power3.in" }).to(q("[data-l=title]"), { scaleY: 0, transformOrigin: "50% 0" }, 0.35);
    else if (scene === "shutters") tl.to(q("[data-l=shutters] i"), { scaleY: 0, transformOrigin: "50% 0", stagger: 0.06, duration: 0.7 });
    else tl.fromTo(page, { opacity: 0, scale: 1.03 }, { opacity: 1, scale: 1, transformOrigin: "50% 40vh", ease: "power2.out" }).to(q("[data-l=fade]"), { opacity: 0 }, 0);
  }, []);

  const go = useCallback((href: string) => {
    const url = new URL(href, location.href);
    if (leaving.current) return;
    if (reduced() || url.pathname === location.pathname) return router.push(href);
    const scene = sceneFor(url.pathname);
    leaving.current = scene;
    router.prefetch(href);
    gsap.set(layer.current, { visibility: "visible" });
    const tl = gsap.timeline({
      defaults: { duration: 0.6, ease: "power3.inOut" },
      onComplete: () => {
        router.push(href, { scroll: true });
        // never leave a visitor behind a curtain if navigation stalls
        failsafe.current = setTimeout(() => leaving.current && enter(scene), 6000);
      },
    });
    if (scene === "arch") tl.set(q("[data-l=arch]"), { display: "block" }).fromTo(q("[data-l=arch]"), { yPercent: 112, borderRadius: "50% 50% 0 0 / 30% 30% 0 0" }, { yPercent: 0, borderRadius: "0% 0% 0 0 / 0% 0% 0 0" });
    else if (scene === "image")
      tl.set(q("[data-l=image]"), { display: "block" })
        .fromTo(q("[data-l=image]"), { clipPath: "inset(50% 38% 50% 38% round 400px 400px 0 0)" }, { clipPath: "inset(0% 0% 0% 0% round 0px 0px 0 0)", duration: 0.85 })
        .fromTo(q("[data-l=image] img"), { scale: 1.45 }, { scale: 1, duration: 0.85 }, 0);
    else if (scene === "title") {
      const span = q("[data-l=title] span")[0];
      span.textContent = titles[url.pathname.split("/")[2]] ?? "";
      tl.set(q("[data-l=title]"), { display: "grid" }).fromTo(q("[data-l=title]"), { scaleY: 0, transformOrigin: "50% 100%" }, { scaleY: 1 }).fromTo(span, { yPercent: 115 }, { yPercent: 0, duration: 0.55, ease: "power3.out" }, 0.35);
    } else if (scene === "shutters") tl.set(q("[data-l=shutters]"), { display: "flex" }).fromTo(q("[data-l=shutters] i"), { scaleY: 0, transformOrigin: "50% 100%" }, { scaleY: 1, stagger: 0.06 });
    else tl.set(q("[data-l=fade]"), { display: "block" }).fromTo(q("[data-l=fade]"), { opacity: 0 }, { opacity: 1, duration: 0.45 }).to(main.current, { scale: 0.975, transformOrigin: "50% 40vh", duration: 0.45 }, 0);
  }, [enter, router, titles]);

  useLayoutEffect(() => {
    if (first.current) { first.current = false; return; }
    lenis.current?.scrollTo(0, { immediate: true, force: true });
    window.scrollTo(0, 0);
    if (leaving.current) enter(leaving.current);
    else requestAnimationFrame(() => ScrollTrigger.refresh());
  }, [path, enter]);

  return (
    <TransitionContext value={{ go, lock }}>
      <div ref={main}>{children}</div>
      <div ref={layer} aria-hidden className="invisible fixed inset-0 z-[90] overflow-hidden">
        <div data-l="fade" className="absolute inset-0 hidden bg-black" />
        <div data-l="arch" className="absolute inset-0 hidden bg-graphite" />
        <div data-l="image" className="absolute inset-0 hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/hair-wide.webp" alt="" loading="lazy" className="h-full w-full object-cover" />
        </div>
        <div data-l="title" className="absolute inset-0 hidden place-items-center bg-ivory text-black">
          <div className="overflow-hidden py-[0.1em]"><span className="serif display-lg block" /></div>
        </div>
        <div data-l="shutters" className="absolute inset-0 hidden">
          {[0, 1, 2, 3, 4].map((i) => <i key={i} className="-mr-px block h-full flex-1 bg-graphite" />)}
        </div>
      </div>
    </TransitionContext>
  );
}

/** Real <a> link (crawlable, opens in new tabs) that plays the page transition on a plain click. */
export function TLink({ href, ...p }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const { go } = useTransition();
  return <Link href={href} {...p} onNavigate={(e) => { e.preventDefault(); go(href); }} />;
}
