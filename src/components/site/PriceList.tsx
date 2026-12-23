"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useDeferredValue, useMemo, useState } from "react";
import type { Locale } from "@/config/site";
import type { Dictionary } from "@/i18n";
import { duration, priceLabel } from "@/lib/format";
import type { Category, Master, Service } from "@/server/content";
import { t } from "@/server/l10n";
import { TLink } from "@/components/motion/Transition";

type Sort = "default" | "cheap" | "expensive" | "fast";

export function PriceList({ locale, d, services, categories, masters }: { locale: Locale; d: Dictionary; services: Service[]; categories: Category[]; masters: Master[] }) {
  const [q, setQ] = useState(""), [cat, setCat] = useState(""), [master, setMaster] = useState(""), [sort, setSort] = useState<Sort>("default");
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const query = useDeferredValue(q.trim().toLowerCase());
  const still = useReducedMotion();
  const p = d.prices;

  const list = useMemo(() => {
    const catName = new Map(categories.map((c) => [c.id, t(c.name, locale)]));
    const rows = services.filter((s) => (!cat || s.category_id === cat) && (!master || s.masters.includes(master)) &&
      (!query || `${t(s.name, locale)} ${t(s.description, locale)} ${catName.get(s.category_id)}`.toLowerCase().includes(query)));
    const by: Record<Sort, (a: Service, b: Service) => number> = { default: () => 0, cheap: (a, b) => (a.price || Infinity) - (b.price || Infinity) || 0, expensive: (a, b) => b.price - a.price, fast: (a, b) => a.duration_min - b.duration_min };
    return rows.sort(by[sort]);
  }, [services, categories, cat, master, query, sort, locale]);

  const groups = sort === "default"
    ? categories.map((c) => ({ id: c.id, name: t(c.name, locale), rows: list.filter((s) => s.category_id === c.id) })).filter((g) => g.rows.length)
    : [{ id: "all", name: "", rows: list }];
  const dirty = q || cat || master || sort !== "default";
  const reset = () => { setQ(""); setCat(""); setMaster(""); setSort("default"); };

  return (
    <>
      <form role="search" onSubmit={(e) => e.preventDefault()} className="z-20 grid gap-x-8 gap-y-3 border-y border-ivory/15 bg-black/94 py-5 sm:grid-cols-2 md:sticky md:top-0 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <label className="block"><span className="text-sm text-muted">{p.search}</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} className="field" /></label>
        <label className="block"><span className="text-sm text-muted">{p.category}</span><select value={cat} onChange={(e) => setCat(e.target.value)} className="field"><option value="">{d.common.all}</option>{categories.map((c) => <option key={c.id} value={c.id}>{t(c.name, locale)}</option>)}</select></label>
        <label className="block"><span className="text-sm text-muted">{p.master}</span><select value={master} onChange={(e) => setMaster(e.target.value)} className="field"><option value="">{p.anyMaster}</option>{masters.map((m) => <option key={m.id} value={m.id}>{t(m.name, locale)}</option>)}</select></label>
        <label className="block"><span className="text-sm text-muted">{p.sort}</span><select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="field"><option value="default">{p.sortDefault}</option><option value="cheap">{p.sortCheap}</option><option value="expensive">{p.sortExpensive}</option><option value="fast">{p.sortFast}</option></select></label>
      </form>
      <div className="flex min-h-14 items-center justify-between gap-4 pt-3 text-sm text-muted">
        <p aria-live="polite">{p.found}: {list.length}</p>
        {dirty && <button type="button" onClick={reset} className="py-2 text-gold hover:text-ivory">{p.reset}</button>}
      </div>
      {!list.length && <p className="serif display-sm max-w-lg py-20">{p.empty}</p>}
      {groups.map((g) => (
        <section key={g.id} aria-label={g.name || p.title} className="pt-10">
          {g.name && <h2 className="display-sm mb-4 text-gold">{g.name}</h2>}
          <ul>
            <AnimatePresence initial={false} mode="popLayout">
              {g.rows.map((s) => {
                const who = master || (chosen[s.id] ?? "");
                return (
                  <motion.li key={s.id} layout={!still && "position"} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: still ? 0 : 0.35 }}
                    className="group grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-3 border-t border-ivory/14 py-5 transition-colors hover:border-gold lg:grid-cols-[1.9fr_6rem_11rem_13rem_auto]">
                    <div><h3 className="font-sans text-lg leading-snug font-medium tracking-normal">{t(s.name, locale)}</h3><p className="mt-1 text-[0.94rem] text-muted">{t(s.description, locale)}</p></div>
                    <p className="text-muted max-lg:order-3">{duration(s.duration_min, locale)}</p>
                    <p className={`text-right text-ivory ${s.price ? "text-lg whitespace-nowrap" : "max-w-32 justify-self-end text-sm text-muted"}`}>{priceLabel(s, locale)}</p>
                    <label className="max-lg:order-4 max-lg:col-span-2"><span className="sr-only">{p.master}: {t(s.name, locale)}</span>
                      <select value={who} disabled={!!master} onChange={(e) => setChosen({ ...chosen, [s.id]: e.target.value })} className="field !py-2.5 !text-[0.95rem]">
                        <option value="">{p.anyMaster}</option>
                        {masters.filter((m) => s.masters.includes(m.id)).map((m) => <option key={m.id} value={m.id}>{t(m.name, locale)}</option>)}
                      </select>
                    </label>
                    <TLink href={`/${locale}/booking?service=${s.id}${who ? `&master=${who}` : ""}`} aria-label={`${d.common.book}: ${t(s.name, locale)}`} className="btn btn-line !min-h-11 !px-5 !py-2 max-lg:order-5 max-lg:col-span-2">{d.common.book}</TLink>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        </section>
      ))}
    </>
  );
}
