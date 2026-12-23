"use client";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Locale } from "@/config/site";
import type { Dictionary } from "@/i18n";
import { addDays, clock, duration, isoWeekday, longDate, monthNames, normalizePhone, priceLabel, today, weekdaysShort, whatsappUrl } from "@/lib/format";
import type { Category, Master, Service, Work } from "@/server/content";
import { t } from "@/server/l10n";
import { TLink } from "@/components/motion/Transition";
import { MasterPortrait } from "@/components/site/MasterPortrait";

type Props = { locale: Locale; d: Dictionary; categories: Category[]; services: Service[]; masters: Master[]; works: Work[] };
type Done = { number: number; master: string; date: string; start: number; service: string; price: number };
type ErrorCode = keyof Dictionary["booking"]["errors"];
const ANY = "any";
const newKey = () => crypto.randomUUID();

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error ?? "NETWORK");
  return data as T;
}

export function BookingFlow({ locale, d, categories, services, masters, works }: Props) {
  const b = d.booking, still = useReducedMotion(), params = useSearchParams();
  const presetService = services.find((s) => s.id === params.get("service"));
  const presetMaster = masters.find((m) => m.id === params.get("master") && (!presetService || m.services.includes(presetService.id)));

  // when the visitor comes from a master's page, only that master's services are offered
  const offer = useMemo(() => (presetMaster ? services.filter((s) => presetMaster.services.includes(s.id)) : services), [services, presetMaster]);
  const [cat, setCat] = useState(presetService?.category_id ?? "");
  const [serviceId, setServiceId] = useState(presetService?.id ?? "");
  const [masterId, setMasterId] = useState(presetMaster?.id ?? "");
  const [date, setDate] = useState(""), [start, setStart] = useState<number | null>(null);
  const [step, setStep] = useState(presetService ? (presetMaster ? 3 : 2) : 0), [dir, setDir] = useState(1);
  const [name, setName] = useState(""), [phone, setPhone] = useState(""), [comment, setComment] = useState(""), [trap, setTrap] = useState("");
  const [touched, setTouched] = useState(false), [sending, setSending] = useState(false), [error, setError] = useState<ErrorCode | null>(null), [done, setDone] = useState<Done | null>(null);
  const [days, setDays] = useState<string[] | null>(null), [slots, setSlots] = useState<number[] | null>(null), [failed, setFailed] = useState(false), [reload, setReload] = useState(0);
  const key = useRef(""), heading = useRef<HTMLHeadingElement>(null), first = useRef(true);

  const service = services.find((s) => s.id === serviceId), master = masters.find((m) => m.id === masterId);
  const go = (n: number) => { setDir(n > step ? 1 : -1); setStep(n); setError(null); };

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    window.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
    heading.current?.focus({ preventScroll: true });
  }, [step, done, still]);

  // a changed choice is a new request; an unchanged one keeps its key, so a retry can never book twice
  useEffect(() => { key.current = newKey(); }, [serviceId, masterId, date, start, name, phone]);

  const query = `service=${serviceId}${masterId && masterId !== ANY ? `&master=${masterId}` : ""}`;
  useEffect(() => {
    if (step !== 3 || !serviceId) return;
    const c = new AbortController();
    setDays(null); setFailed(false);
    api<{ days: string[] }>(`/api/availability?${query}`, { signal: c.signal })
      .then((r) => { setDays(r.days); setDate((x) => (r.days.includes(x) ? x : r.days[0] ?? "")); })
      .catch(() => { if (!c.signal.aborted) setFailed(true); });
    return () => c.abort();
  }, [step, serviceId, query, reload]);
  useEffect(() => {
    if (step !== 3 || !date || !days?.includes(date)) return;
    const c = new AbortController();
    setSlots(null);
    api<{ slots: number[] }>(`/api/availability?${query}&date=${date}`, { signal: c.signal })
      .then((r) => { setSlots(r.slots); setStart((x) => (x !== null && r.slots.includes(x) ? x : null)); })
      .catch(() => { if (!c.signal.aborted) setFailed(true); });
    return () => c.abort();
  }, [step, date, days, query]);

  const okName = name.trim().length >= 2, okPhone = normalizePhone(phone) !== null;
  const submit = useCallback(async (viaWhatsapp: boolean) => {
    setTouched(true); setError(null);
    if (!okName || !okPhone || start === null || !service || sending) return;
    // opened inside the click, otherwise browsers block it as a pop-up
    const tab = viaWhatsapp ? window.open("about:blank", "_blank") : null;
    if (tab) tab.opener = null;
    setSending(true);
    try {
      const { booking } = await api<{ booking: Done }>("/api/bookings", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: key.current, service: service.id, master: masterId === ANY ? null : masterId, date, start, name, phone, comment, locale, website: trap }),
      });
      if (tab) tab.location.href = message(booking);
      setDone(booking);
    } catch (e) {
      tab?.close();
      const code = (e instanceof Error && e.message in b.errors ? e.message : "NETWORK") as ErrorCode;
      setError(code);
      if (code === "SLOT_TAKEN" || code === "BAD_DATE") { setStart(null); setDir(-1); setStep(3); }
    } finally {
      setSending(false);
    }
    // message() only reads the values listed here
  }, [okName, okPhone, start, service, sending, masterId, date, name, phone, comment, locale, trap, b.errors]); // eslint-disable-line react-hooks/exhaustive-deps

  const message = (r: Done) => whatsappUrl({ name: name.trim(), service: r.service, master: r.master, date: longDate(r.date, locale), time: clock(r.start), phone: normalizePhone(phone) ?? phone });

  if (done) return (
    <section className="relative grid min-h-svh place-items-center overflow-hidden px-5 pt-28 pb-20 text-center">
      <div className="framed !absolute inset-x-3 top-(--header) bottom-3 overflow-hidden"><Image src="/images/flower.webp" alt="" fill priority sizes="100vw" className="object-cover brightness-[.36]" /></div>
      <motion.div initial={still ? false : { clipPath: "inset(100% 0% 0% 0% round 999px 999px 0px 0px)" }} animate={{ clipPath: "inset(0% 0% 0% 0% round 999px 999px 0px 0px)" }} transition={{ duration: 1.3, ease: [0.65, 0, 0.2, 1] }}
        className="relative w-full max-w-lg bg-ivory px-7 pt-32 pb-12 text-black sm:px-14">
        <h1 ref={heading} tabIndex={-1} className="display-md outline-none">{b.doneTitle}</h1>
        <p className="mt-4 text-black/75">{b.doneText}</p>
        <dl className="mt-8 grid gap-2 text-left">
          {[[b.number, `TB-${done.number}`], [d.nav.services, done.service], [b.steps[2], done.master], [b.steps[3], `${longDate(done.date, locale)}, ${clock(done.start)}`], [b.total, priceLabel(service ?? done, locale)]].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-6 border-b border-black/15 py-2"><dt className="text-black/70">{k}</dt><dd className="text-right font-medium">{v}</dd></div>
          ))}
        </dl>
        <a href={message(done)} target="_blank" rel="noopener" className="btn mt-9 w-full bg-black text-ivory uppercase before:bg-gold-deep">{d.common.bookWhatsapp}</a>
        <div className="mt-5 flex justify-center gap-7">
          <TLink href={`/${locale}`} className="link py-1">{b.home}</TLink>
          <button type="button" className="link py-1" onClick={() => { setDone(null); setStart(null); setServiceId(""); setMasterId(""); setCat(""); setTouched(false); setComment(""); setStep(0); }}>{b.again}</button>
        </div>
      </motion.div>
    </section>
  );

  const option = "group flex w-full items-center gap-5 border-t border-ivory/16 py-4 text-left transition-colors hover:border-gold hover:text-gold aria-pressed:text-gold";
  const summary: [string, string, number][] = [
    ...(service ? [[b.steps[1], t(service.name, locale), 1] as [string, string, number]] : []),
    ...(masterId ? [[b.steps[2], master ? t(master.name, locale) : b.anyMaster, 2] as [string, string, number]] : []),
    ...(date && start !== null ? [[b.steps[3], `${longDate(date, locale)}, ${clock(start)}`, 3] as [string, string, number]] : []),
  ];
  const visual = service?.image || categories.find((c) => c.id === cat)?.image || "/images/salon-mirror.webp";

  return (
    <div className="grid lg:min-h-svh lg:grid-cols-[1fr_minmax(0,30vw)]">
      <div className="gutter mx-auto w-full max-w-4xl pt-[calc(var(--header)+1.5rem)] pb-36 lg:pt-[calc(var(--header)+4vh)]">
        <div className="mb-9">
          <div className="mb-3 flex items-center justify-between text-sm text-muted">
            <p>{b.step} {step + 1} {b.of} {b.steps.length}: <span className="text-ivory">{b.steps[step]}</span></p>
            {step > 0 && <button type="button" onClick={() => go(step === 3 && presetMaster ? 1 : step - 1)} className="-my-2 py-2 text-gold hover:text-ivory">← {d.common.back}</button>}
          </div>
          <div role="progressbar" aria-label={b.title} aria-valuemin={1} aria-valuemax={5} aria-valuenow={step + 1} className="h-px bg-ivory/20">
            <motion.div className="h-px origin-left bg-gold shadow-[0_0_12px_#c5a46d]" initial={false} animate={{ scaleX: (step + 1) / b.steps.length }} transition={{ duration: still ? 0 : 0.8, ease: [0.22, 0.8, 0.2, 1] }} />
          </div>
        </div>

        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.div key={step} custom={dir} variants={{ in: (n: number) => ({ opacity: 0, x: 44 * n }), on: { opacity: 1, x: 0 }, out: (n: number) => ({ opacity: 0, x: -44 * n }) }} initial="in" animate="on" exit="out" transition={{ duration: still ? 0 : 0.32, ease: "easeOut" }}>
            <h1 ref={heading} tabIndex={-1} className="display-md mb-8 outline-none">{b.q[step]}</h1>
            {error && step !== 4 && <p role="alert" className="mb-6 border-l-2 border-rust pl-4 text-rust">{b.errors[error]}</p>}

            {step === 0 && (
              <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 xl:grid-cols-4">
                {categories.filter((c) => offer.some((s) => s.category_id === c.id)).map((c) => (
                  <li key={c.id}>
                    <button type="button" aria-pressed={cat === c.id} onClick={() => { setCat(c.id); go(1); }} className="group block w-full text-left aria-pressed:text-gold">
                      <span className="arch framed framed-sm block aspect-[4/5]"><Image src={c.image} alt="" fill sizes="(max-width: 640px) 45vw, 220px" className="object-cover transition-[scale] duration-1000 ease-silk group-hover:scale-105" /></span>
                      <span className="serif mt-3 block text-[1.35rem] leading-[1.1] transition-colors group-hover:text-gold">{t(c.name, locale)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {step === 1 && (
              <ul>
                {offer.filter((s) => s.category_id === cat).map((s) => (
                  <li key={s.id}>
                    <button type="button" aria-pressed={serviceId === s.id} className={`${option} flex-wrap justify-between sm:flex-nowrap`}
                      onClick={() => { setServiceId(s.id); setStart(null); const keep = presetMaster && presetMaster.services.includes(s.id); if (!keep) setMasterId(""); go(keep ? 3 : 2); }}>
                      <span className="min-w-0 basis-full sm:basis-auto"><span className="serif block text-2xl leading-tight">{t(s.name, locale)}</span><span className="mt-1 block text-ivory/70">{t(s.description, locale)}</span></span>
                      <span className="flex shrink-0 gap-4 sm:block sm:text-right"><span className="block">{priceLabel(s, locale)}</span><span className="text-ivory/70">{duration(s.duration_min, locale)}</span></span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {step === 2 && service && (
              <ul>
                <li><button type="button" aria-pressed={masterId === ANY} onClick={() => { setMasterId(ANY); setStart(null); go(3); }} className={option}>
                  <span aria-hidden className="grid h-20 w-16 shrink-0 place-items-center rounded-t-full border border-gold text-2xl text-gold">✦</span>
                  <span><span className="serif block text-2xl leading-tight">{b.anyMaster}</span><span className="text-ivory/70">{b.anyMasterText}</span></span>
                </button></li>
                {masters.filter((m) => m.services.includes(service.id)).map((m) => (
                  <li key={m.id}><button type="button" aria-pressed={masterId === m.id} onClick={() => { setMasterId(m.id); setStart(null); go(3); }} className={option}>
                    <span className="arch framed framed-sm h-20 w-16 shrink-0 [&_.serif]:!text-3xl"><MasterPortrait master={m} works={works} locale={locale} sizes="64px" /></span>
                    <span><span className="serif block text-2xl leading-tight">{t(m.name, locale)}</span><span className="text-ivory/70">{t(m.role, locale)}</span></span>
                  </button></li>
                ))}
              </ul>
            )}

            {step === 3 && (
              failed ? <div role="alert" className="grid justify-items-start gap-5"><p>{b.loadError}</p><button type="button" className="btn btn-line" onClick={() => setReload((x) => x + 1)}>{b.retry}</button></div>
              : days?.length === 0 ? <div className="grid justify-items-start gap-5"><p>{b.noDays}</p><a className="btn btn-gold" href={whatsappUrl()} target="_blank" rel="noopener">{d.contacts.write}</a></div>
              : (
                <div className="grid gap-10 md:grid-cols-[1fr_1fr]" aria-busy={!days}>
                  <Calendar days={days} value={date} onPick={(x) => { setDate(x); setStart(null); }} locale={locale} b={b} />
                  <div>
                    <h2 className="mb-4 font-sans text-base font-medium tracking-normal">{b.slotsFor}{date && <span className="text-muted">, {longDate(date, locale)}</span>}</h2>
                    <div aria-live="polite">
                      {!slots ? <p className="text-muted">{b.loading}</p> : !slots.length ? <p>{b.noSlots}</p> : (
                        <div className="grid grid-cols-4 gap-2 sm:grid-cols-5 md:grid-cols-3 xl:grid-cols-4">
                          {slots.map((s) => <button key={s} type="button" aria-pressed={start === s} onClick={() => { setStart(s); go(4); }} className="min-h-12 border border-ivory/25 transition-colors hover:border-gold hover:text-gold aria-pressed:bg-gold aria-pressed:text-black">{clock(s)}</button>)}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )
            )}

            {step === 4 && (
              <form noValidate onSubmit={(e) => { e.preventDefault(); void submit(false); }} className="grid max-w-xl gap-7">
                <label>{b.name}<input name="name" autoComplete="given-name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder={b.namePh} className="field" aria-invalid={touched && !okName} aria-describedby="e-name" />
                  <span id="e-name" className="mt-1.5 block min-h-5 text-sm text-rust">{touched && !okName && b.nameError}</span></label>
                <label>{b.phone}<input name="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={24} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={b.phonePh} className="field" aria-invalid={touched && !okPhone} aria-describedby="e-phone" />
                  <span id="e-phone" className="mt-1.5 block min-h-5 text-sm text-rust">{touched && !okPhone && b.phoneError}</span></label>
                <label>{b.comment} <span className="text-muted">({b.optional})</span><textarea name="comment" rows={2} maxLength={600} value={comment} onChange={(e) => setComment(e.target.value)} placeholder={b.commentPh} className="field resize-y" /></label>
                {/* bots fill every field; people never see this one */}
                <input type="text" name="website" value={trap} onChange={(e) => setTrap(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px]" />
                <Summary rows={summary} b={b} edit={go} total={service && priceLabel(service, locale)} className="lg:hidden" />
                {error && <p role="alert" className="border-l-2 border-rust pl-4 text-rust">{b.errors[error]}</p>}
                <div className="grid gap-3">
                  <button type="submit" disabled={sending} className="btn btn-gold">{sending ? b.sending : b.confirm}</button>
                  <button type="button" disabled={sending} onClick={() => void submit(true)} className="btn btn-line uppercase">{d.common.bookWhatsapp}</button>
                </div>
                <p className="text-sm text-muted">{b.privacy}</p>
              </form>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <aside className="relative hidden overflow-hidden lg:block">
        <div className="sticky top-0 h-svh">
          <div className="framed !absolute inset-x-3 top-(--header) bottom-3 overflow-hidden">
          <AnimatePresence initial={false}>
            <motion.div key={visual} initial={{ opacity: 0, scale: still ? 1 : 1.08 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: still ? 0 : 1.1 }} className="absolute inset-0"><Image src={visual} alt="" fill sizes="30vw" priority className="object-cover" /></motion.div>
          </AnimatePresence>
          <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black via-black/55 to-black/10 p-9">
            {summary.length > 0 && <Summary rows={summary} b={b} edit={go} total={service && priceLabel(service, locale)} />}
          </div>
          </div>
        </div>
      </aside>
    </div>
  );
}

function Summary({ rows, b, edit, total, className = "" }: { rows: [string, string, number][]; b: Dictionary["booking"]; edit: (n: number) => void; total?: string; className?: string }) {
  return (
    <div className={className}>
      <h2 className="mb-3 text-2xl">{b.summary}</h2>
      <dl>
        {rows.map(([k, v, n]) => (
          <div key={k} className="flex items-baseline justify-between gap-4 border-t border-ivory/20 py-2.5">
            <div><dt className="text-sm text-ivory/70">{k}</dt><dd>{v}</dd></div>
            <button type="button" onClick={() => edit(n)} aria-label={`${b.changed}: ${k}`} className="py-1 text-sm text-gold hover:text-ivory">{b.changed}</button>
          </div>
        ))}
        {total && <div className="flex justify-between border-t border-ivory/20 py-3"><dt className="text-ivory/70">{b.total}</dt><dd className="text-lg text-gold">{total}</dd></div>}
      </dl>
    </div>
  );
}

function Calendar({ days, value, onPick, locale, b }: { days: string[] | null; value: string; onPick: (d: string) => void; locale: Locale; b: Dictionary["booking"] }) {
  const now = today();
  const [month, setMonth] = useState((value || now).slice(0, 7));
  useEffect(() => { if (value) setMonth(value.slice(0, 7)); }, [value]);
  const open = new Set(days ?? []), last = days?.at(-1)?.slice(0, 7) ?? month;
  const from = `${month}-01`, [y, m] = month.split("-").map(Number);
  const cells = Array.from({ length: new Date(Date.UTC(y, m, 0)).getUTCDate() }, (_, i) => addDays(from, i));
  const shift = (n: number) => setMonth(new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7));
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <button type="button" onClick={() => shift(-1)} disabled={month <= now.slice(0, 7)} aria-label={b.prevMonth} className="grid size-11 place-items-center text-gold disabled:opacity-25">←</button>
        <p className="serif text-2xl" aria-live="polite">{monthNames[locale][m - 1]} {y}</p>
        <button type="button" onClick={() => shift(1)} disabled={month >= last} aria-label={b.nextMonth} className="grid size-11 place-items-center text-gold disabled:opacity-25">→</button>
      </div>
      <div role="group" aria-label={b.pickDay} className="grid grid-cols-7 gap-1 text-center">
        {weekdaysShort[locale].map((w, i) => <span key={i} className="pb-1 text-sm text-muted">{w}</span>)}
        {cells.map((c, i) => (
          <button key={c} type="button" disabled={!open.has(c)} aria-pressed={c === value} aria-label={longDate(c, locale)} onClick={() => onPick(c)} style={i ? undefined : { gridColumnStart: isoWeekday(c) }}
            className="relative aspect-square min-h-10 transition-colors enabled:hover:text-gold disabled:text-ivory/28 aria-pressed:bg-gold aria-pressed:text-black">
            {+c.slice(8)}{c === now && <i className="absolute bottom-1.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-current" />}
          </button>
        ))}
      </div>
    </div>
  );
}
