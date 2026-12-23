"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { locales, localeLabels, localeTags, site, type Locale } from "@/config/site";
import type { Dictionary } from "@/i18n";
import { gsap, reduced } from "@/components/motion/gsap";
import { TLink, useTransition } from "@/components/motion/Transition";
import { Magnetic } from "@/components/motion/effects";

const pages = ["services", "prices", "masters", "portfolio", "about", "contacts"] as const;

export function Header({ locale, d }: { locale: Locale; d: Pick<Dictionary, "nav" | "common"> }) {
  const path = usePathname();
  const { lock } = useTransition();
  const [open, setOpen] = useState(false), [solid, setSolid] = useState(false), [hidden, setHidden] = useState(false);
  const menu = useRef<HTMLDialogElement>(null);
  const rest = path.split("/").slice(2).join("/");
  const booking = rest.startsWith("booking");

  useEffect(() => {
    let last = scrollY;
    const on = () => {
      const y = scrollY;
      setSolid(y > 40);
      if (Math.abs(y - last) > 6) { setHidden(y > last && y > 400); last = y; }
    };
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  useEffect(() => { setOpen(false); setHidden(false); }, [path]);
  useEffect(() => {
    const el = menu.current!;
    if (open && !el.open) {
      el.showModal();
      lock(true);
      if (!reduced()) {
        gsap.fromTo(el, { clipPath: "inset(0% 0% 100% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.8, ease: "power4.inOut" });
        gsap.fromTo(el.querySelectorAll("[data-item]"), { yPercent: 110 }, { yPercent: 0, stagger: 0.055, duration: 0.9, delay: 0.3 });
      }
    } else if (!open && el.open) { el.close(); lock(false); }
  }, [open, lock]);

  const Locales = ({ className = "" }) => (
    <nav aria-label={d.common.language} className={`flex gap-1 text-sm ${className}`}>
      {locales.map((l) => (
        <a key={l} href={`/${l}${rest ? `/${rest}` : ""}`} hrefLang={localeTags[l]} lang={l} aria-current={l === locale ? "true" : undefined}
          className="px-2 py-2.5 text-muted transition-colors hover:text-ivory aria-[current]:text-gold">{localeLabels[l]}</a>
      ))}
    </nav>
  );
  const Logo = <TLink href={`/${locale}`} aria-label={`${site.brand}, ${d.nav.home}`} className="serif py-2 text-[clamp(1rem,4.6vw,1.3rem)] tracking-[0.05em] whitespace-nowrap uppercase text-ivory">{site.brand}</TLink>;

  return (
    <>
      <header className={`fixed inset-x-0 top-0 z-50 transition-[transform,background-color] duration-500 ease-silk focus-within:translate-y-0 ${hidden && !open ? "-translate-y-full" : ""} ${solid ? "bg-black/88 backdrop-blur-md" : ""}`}>
        <div className="gutter flex h-(--header) items-center justify-between gap-6">
          {Logo}
          <nav aria-label={d.common.menu} className="hidden items-center xl:flex">
            {pages.map((p) => {
              const on = rest.split("/")[0] === p;
              return (
                <TLink key={p} href={`/${locale}/${p}`} aria-current={on ? "page" : undefined} className="group relative whitespace-nowrap px-2.5 py-3 text-[0.9rem] text-ivory/80 transition-colors hover:text-ivory aria-[current]:text-gold 2xl:px-4 2xl:text-[0.94rem]">
                  {d.nav[p]}
                  <span className="absolute inset-x-2.5 bottom-2 h-px origin-right scale-x-0 bg-gold transition-transform duration-500 ease-silk group-hover:origin-left group-hover:scale-x-100 2xl:inset-x-4" />
                </TLink>
              );
            })}
          </nav>
          <div className="flex items-center gap-3">
            <Locales className="hidden sm:flex" />
            {!booking && <Magnetic className="hidden sm:block"><TLink href={`/${locale}/booking`} className="btn btn-gold !min-h-11 !px-6 !py-2">{d.common.book}</TLink></Magnetic>}
            <button type="button" onClick={() => setOpen(true)} className="-mr-3 grid size-12 place-items-center xl:hidden" aria-label={d.common.menu} aria-expanded={open}>
              <span className="grid gap-[7px]"><i className="block h-px w-7 bg-ivory" /><i className="ml-auto block h-px w-5 bg-gold" /></span>
            </button>
          </div>
        </div>
      </header>

      <dialog ref={menu} onClose={() => setOpen(false)} aria-label={d.common.menu} className="m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto bg-graphite text-ivory backdrop:bg-transparent">
        <div className="gutter flex min-h-full flex-col pb-10">
          <div className="flex h-(--header) shrink-0 items-center justify-between">
            <span className="serif text-[clamp(1rem,4.6vw,1.3rem)] tracking-[0.05em] uppercase">{site.brand}</span>
            <button type="button" onClick={() => setOpen(false)} aria-label={d.common.close} className="-mr-3 grid size-12 place-items-center text-3xl leading-none font-light">×</button>
          </div>
          <nav className="my-auto grid py-6">
            {pages.map((p) => (
              <div key={p} className="overflow-hidden">
                <TLink data-item href={`/${locale}/${p}`} onClick={() => setOpen(false)} className="serif block py-2 text-[clamp(2.3rem,10.5vw,4rem)] leading-[1.05]">{d.nav[p]}</TLink>
              </div>
            ))}
          </nav>
          <div className="flex items-center justify-between gap-4">
            <TLink href={`/${locale}/booking`} onClick={() => setOpen(false)} className="btn btn-gold flex-1">{d.common.book}</TLink>
            <Locales />
          </div>
        </div>
      </dialog>

      {/* phones: booking is always one thumb-tap away */}
      {!booking && (
        <div className={`fixed inset-x-0 bottom-0 z-40 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-transform duration-500 ease-silk sm:hidden ${solid ? "" : "translate-y-full"}`}>
          <TLink href={`/${locale}/booking`} tabIndex={solid ? 0 : -1} className="btn btn-gold w-full shadow-[0_8px_40px_rgba(0,0,0,.55)]">{d.common.book}</TLink>
        </div>
      )}
    </>
  );
}
