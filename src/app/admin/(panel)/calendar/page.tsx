import Link from "next/link";
import { requireAdmin } from "@/server/auth";
import { listBookings, statusLabels } from "@/server/bookings";
import { loadContent, t } from "@/server/content";
import { addDays, clock, isoWeekday, longDate, today, weekdaysShort } from "@/lib/format";
import { Title } from "@/components/admin/blocks";

const PX = 1.15; // pixels per minute

export default async function Calendar({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  await requireAdmin();
  const q = (await searchParams).date ?? "", date = /^\d{4}-\d{2}-\d{2}$/.test(q) && !Number.isNaN(Date.parse(q)) ? q : today();
  const monday = addDays(date, 1 - isoWeekday(date)), week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const [all, c] = await Promise.all([listBookings({ from: monday, to: week[6], limit: 2000 }), loadContent()]);
  const live = all.filter((b) => b.status !== "cancelled"), day = live.filter((b) => b.date === date), wd = isoWeekday(date);
  const cols = c.masters.filter((m) => m.active || day.some((b) => b.master_id === m.id)).map((m) => {
    const off = c.timeOff.find((o) => (o.master_id === m.id || !o.master_id) && o.date_from <= date && o.date_to >= date);
    const h = c.schedule.find((s) => s.master_id === m.id && s.weekday === wd) ?? c.schedule.find((s) => !s.master_id && s.weekday === wd);
    return { m, off, h: off || !h?.is_working ? null : h, items: day.filter((b) => b.master_id === m.id) };
  });
  const from = Math.floor(Math.min(600, ...cols.flatMap((x) => [x.h?.start_min ?? 600, ...x.items.map((b) => b.start_min)])) / 60) * 60;
  const to = Math.ceil(Math.max(1260, ...cols.flatMap((x) => [x.h?.end_min ?? 1260, ...x.items.map((b) => b.end_min)])) / 60) * 60;
  const hours = Array.from({ length: (to - from) / 60 + 1 }, (_, i) => from + i * 60);
  const block = (a: number, b: number) => ({ top: (a - from) * PX, height: (b - a) * PX });
  return (
    <>
      <Title aside={<div className="flex gap-5"><Link href={`?date=${addDays(date, -7)}`} className="py-1 text-gold">← Неделя</Link><Link href="?" className="py-1">Сегодня</Link><Link href={`?date=${addDays(date, 7)}`} className="py-1 text-gold">Неделя →</Link></div>}>{longDate(date, "ru")}</Title>
      <nav aria-label="Дни недели" className="mb-7 grid grid-cols-7 gap-1.5">
        {week.map((d, i) => { const n = live.filter((b) => b.date === d).length; return (
          <Link key={d} href={`?date=${d}`} aria-current={d === date ? "date" : undefined} className="rounded-md bg-charcoal py-2.5 text-center hover:bg-graphite aria-[current]:bg-gold aria-[current]:text-black">
            <span className="block text-sm opacity-75">{weekdaysShort.ru[i]}</span><span className="block text-xl font-medium">{+d.slice(8)}</span><span className="block text-sm opacity-75" title="Записей">{n || "–"}</span>
          </Link>); })}
      </nav>
      <div className="overflow-x-auto rounded-lg bg-charcoal p-4">
        <div className="grid min-w-max" style={{ gridTemplateColumns: `3.5rem repeat(${cols.length}, minmax(9.5rem, 1fr))` }}>
          <span />{cols.map(({ m, off }) => <div key={m.id} className="px-2 pb-4"><p className="font-medium">{t(m.name, "ru")}</p><p className="text-sm text-muted">{off ? off.reason || "Нет на работе" : t(m.role, "ru")}</p></div>)}
          <div className="relative" style={{ height: (to - from) * PX }}>{hours.map((h) => <span key={h} className="absolute -translate-y-1/2 text-sm text-muted" style={{ top: (h - from) * PX }}>{clock(h)}</span>)}</div>
          {cols.map(({ m, h, items }) => (
            <div key={m.id} className="relative border-l border-ivory/10 bg-black/45" style={{ height: (to - from) * PX }}>
              {h && <div className="absolute inset-x-0 bg-graphite" style={block(h.start_min, h.end_min)} />}
              {h?.break_start != null && h.break_end != null && <div className="absolute inset-x-0 grid place-items-center bg-black/60 text-sm text-muted" style={block(h.break_start, h.break_end)}>Перерыв</div>}
              {hours.map((x) => <i key={x} className="absolute inset-x-0 h-px bg-ivory/8" style={{ top: (x - from) * PX }} />)}
              {items.map((b) => (
                <Link key={b.id} href={`/admin?from=${b.date}&to=${b.date}&q=${b.number}`} title={`${b.customer_name}, ${b.phone}. ${b.service_name}. ${statusLabels[b.status]}`} style={block(b.start_min, b.end_min)}
                  className={`absolute inset-x-1 overflow-hidden rounded px-2 py-1 text-sm leading-snug hover:z-10 hover:outline-2 hover:outline-ivory ${b.status === "new" ? "bg-gold text-black" : b.status === "confirmed" ? "bg-ivory text-black" : "bg-muted text-black"}`}>
                  <b className="font-medium">{clock(b.start_min)}</b> {b.customer_name}<span className="block opacity-80">{b.service_name}</span>
                </Link>))}
            </div>))}
        </div>
      </div>
      <p className="mt-4 flex flex-wrap gap-5 text-sm text-muted"><span><i className="mr-2 inline-block size-3 rounded-sm bg-gold" />Новая</span><span><i className="mr-2 inline-block size-3 rounded-sm bg-ivory" />Подтверждена</span><span><i className="mr-2 inline-block size-3 rounded-sm bg-muted" />Завершена или не пришёл</span></p>
    </>
  );
}
