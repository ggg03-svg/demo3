"use client";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Locale } from "@/config/site";
import type { Dictionary } from "@/i18n";
import type { Master, PortfolioCategory, Work } from "@/server/content";
import { t } from "@/server/l10n";
import { TLink, useTransition } from "@/components/motion/Transition";

/** Magazine rhythm: crops vary so the wall never settles into a grid. */
const crops = ["4/5", "1/1", "3/4", "5/6", "2/3", "1/1", "4/5"];

function useColumns() {
  const [n, setN] = useState(3);
  useEffect(() => {
    const f = () => setN(innerWidth < 700 ? 2 : innerWidth < 1250 ? 3 : 4);
    f();
    addEventListener("resize", f);
    return () => removeEventListener("resize", f);
  }, []);
  return n;
}

export function Gallery({ locale, d, works, categories, masters }: { locale: Locale; d: Dictionary; works: Work[]; categories: PortfolioCategory[]; masters: Master[] }) {
  const [cat, setCat] = useState(""), [master, setMaster] = useState("");
  const [open, setOpen] = useState<string | null>(null), [dir, setDir] = useState(1);
  const still = useReducedMotion(), cols = useColumns(), { lock } = useTransition();
  const wanted = useSearchParams().get("work");
  const box = useRef<HTMLDialogElement>(null);
  const names = useMemo(() => new Map(masters.map((m) => [m.id, t(m.name, locale)])), [masters, locale]);
  const cats = useMemo(() => new Map(categories.map((c) => [c.id, t(c.name, locale)])), [categories, locale]);
  const list = works.filter((w) => (!cat || w.category_id === cat) && (!master || w.master_id === master));
  const at = list.findIndex((w) => w.id === open), work = list[at];

  useEffect(() => { if (wanted && works.some((w) => w.id === wanted)) setOpen(wanted); }, [wanted, works]);
  useEffect(() => {
    const el = box.current!;
    if (work && !el.open) { el.showModal(); lock(true); }
    if (!work && el.open) { el.close(); lock(false); }
  }, [work, lock]);
  useEffect(() => () => lock(false), [lock]);

  const step = useCallback((n: number) => { setDir(n); setOpen(list[(at + n + list.length) % list.length].id); }, [at, list]);
  const columns = Array.from({ length: cols }, (_, c) => list.map((w, i) => ({ w, i })).filter(({ i }) => i % cols === c));
  const chip = (on: boolean) => `py-2.5 whitespace-nowrap transition-colors ${on ? "text-gold" : "text-ivory/70 hover:text-ivory"}`;

  return (
    <div className="px-2 pb-28 md:px-4">
      <div className="mb-8 flex flex-wrap items-center justify-center gap-x-10 gap-y-3 px-3">
        <div role="group" aria-label={d.prices.category} className="flex flex-wrap justify-center gap-x-6">
          <button type="button" aria-pressed={!cat} onClick={() => setCat("")} className={chip(!cat)}>{d.common.all}</button>
          {categories.map((c) => <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => setCat(c.id)} className={chip(cat === c.id)}>{t(c.name, locale)}</button>)}
        </div>
        <label className="flex items-center gap-3 text-ivory/70">{d.portfolio.master}
          <select value={master} onChange={(e) => setMaster(e.target.value)} className="field !w-auto !py-2"><option value="">{d.common.all}</option>{masters.filter((m) => works.some((w) => w.master_id === m.id)).map((m) => <option key={m.id} value={m.id}>{names.get(m.id)}</option>)}</select>
        </label>
      </div>
      {!list.length && <p className="serif display-sm py-24 text-center">{d.portfolio.empty}</p>}
      <div className="flex items-start gap-2 md:gap-4">
        {columns.map((col, c) => (
          <div key={c} className={`grid flex-1 gap-2 md:gap-4 ${c % 2 ? "mt-14 md:mt-24" : ""}`}>
            <AnimatePresence mode="popLayout" initial={false}>
              {col.map(({ w, i }) => (
                <motion.button key={w.id} type="button" layout={!still} onClick={() => { setDir(1); setOpen(w.id); }} data-cursor={d.common.view} aria-label={`${d.portfolio.open}: ${t(w.title, locale)}`}
                  initial={{ opacity: 0, clipPath: "inset(50% 0% 0% 0%)" }} animate={{ opacity: 1, clipPath: "inset(0% 0% 0% 0%)" }} exit={{ opacity: 0, scale: 0.94 }} transition={{ duration: still ? 0 : 0.7, ease: [0.22, 0.8, 0.2, 1] }}
                  className="group block w-full text-left">
                  <span className="framed block overflow-hidden" style={{ aspectRatio: crops[i % crops.length] }}>
                  <Image src={w.image} alt={t(w.title, locale)} fill sizes="(max-width: 700px) 50vw, (max-width: 1250px) 33vw, 25vw" priority={i < 2} className="object-cover transition-[scale] duration-[1.6s] ease-silk group-hover:scale-[1.08]" />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-black/0 p-4 pt-16 transition-opacity duration-500 max-md:hidden md:opacity-0 md:group-hover:opacity-100 md:group-focus-visible:opacity-100">
                    <span className="serif block text-2xl leading-tight">{t(w.title, locale)}</span><span className="text-sm text-ivory/80">{names.get(w.master_id ?? "")}</span>
                  </span>
                  </span>
                </motion.button>
              ))}
            </AnimatePresence>
          </div>
        ))}
      </div>

      <dialog ref={box} aria-label={work ? t(work.title, locale) : d.portfolio.title} onClose={() => setOpen(null)} onKeyDown={(e) => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); }}
        className="m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-black text-ivory backdrop:bg-black">
        {work && (
          <div className="grid h-full grid-rows-[1fr_auto] md:grid-cols-[1fr_24rem] md:grid-rows-1">
            <div className="relative overflow-hidden">
              <div aria-hidden className="framed !absolute inset-3 pointer-events-none z-10 md:inset-5" />
              <AnimatePresence initial={false} custom={dir}>
                <motion.div key={work.id} custom={dir} drag={still ? false : "x"} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.18} onDragEnd={(_, i) => { if (Math.abs(i.offset.x) > 70) step(i.offset.x < 0 ? 1 : -1); }}
                  variants={{ in: (n: number) => ({ clipPath: n > 0 ? "inset(0% 0% 0% 100%)" : "inset(0% 100% 0% 0%)", scale: 1.12 }), on: { clipPath: "inset(0% 0% 0% 0%)", scale: 1 }, out: { opacity: 0.4, scale: 0.97 } }}
                  initial={still ? false : "in"} animate="on" exit="out" transition={{ duration: still ? 0 : 0.8, ease: [0.65, 0, 0.2, 1] }} className="absolute inset-0 cursor-grab touch-pan-y active:cursor-grabbing">
                  <Image src={work.image} alt={t(work.title, locale)} fill sizes="(max-width: 768px) 100vw, 75vw" draggable={false} className="object-contain md:p-6" />
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="flex flex-col justify-end gap-4 bg-charcoal p-6 pb-8 md:p-9">
              <p className="text-gold">{cats.get(work.category_id)}</p>
              <h2 className="display-sm">{t(work.title, locale)}</h2>
              <p className="text-ivory/80">{t(work.description, locale)}</p>
              {work.master_id && <TLink href={`/${locale}/masters/${work.master_id}`} onClick={() => setOpen(null)} className="link self-start">{names.get(work.master_id)}</TLink>}
              <div className="mt-3 flex items-center gap-2">
                <button type="button" onClick={() => step(-1)} aria-label={d.common.prev} className="btn btn-line size-12 !p-0">←</button>
                <button type="button" onClick={() => step(1)} aria-label={d.common.nextOne} className="btn btn-line size-12 !p-0">→</button>
                <span className="ml-2 text-sm text-muted">{at + 1} / {list.length}</span>
                <button type="button" onClick={() => setOpen(null)} className="btn btn-gold ml-auto !min-h-12 !px-5 !py-2">{d.common.close}</button>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
