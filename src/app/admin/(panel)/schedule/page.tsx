import { requireAdmin } from "@/server/auth";
import { loadContent, t, type DayHours } from "@/server/content";
import { clock, longDate, today, weekdaysShort } from "@/lib/format";
import { ActionForm, Check, Field, RemoveButton, Select } from "@/components/admin/ui";
import { Panel, Row, Title } from "@/components/admin/blocks";
import { addTimeOff, saveWeek } from "../../actions";

function Week({ master, own, salon }: { master?: string; own: DayHours[]; salon: DayHours[] }) {
  const time = "rounded-md border border-ivory/20 bg-black/40 px-2 py-2 focus:border-gold focus:outline-none";
  return (
    <ActionForm action={saveWeek}>
      <input type="hidden" name="master_id" value={master ?? ""} />
      {master && <div className="mb-4"><Check label="Работает по графику салона" name="inherit" on={!own.length} /></div>}
      <div className="grid gap-2 overflow-x-auto">
        {[1, 2, 3, 4, 5, 6, 7].map((d) => {
          const h = own.find((x) => x.weekday === d) ?? salon.find((x) => x.weekday === d), day = weekdaysShort.ru[d - 1];
          return (
            <div key={d} className="grid min-w-[36rem] grid-cols-[5rem_1fr_1.3fr] items-center gap-4">
              <Check label={day} name={`on_${d}`} on={h?.is_working ?? true} />
              <div className="flex items-center gap-2"><input type="time" name={`s_${d}`} aria-label={`${day}: начало`} defaultValue={clock(h?.start_min ?? 600)} className={time} />–<input type="time" name={`e_${d}`} aria-label={`${day}: конец`} defaultValue={clock(h?.end_min ?? 1260)} className={time} /></div>
              <div className="flex items-center gap-2 text-sm text-muted">Перерыв<input type="time" name={`bs_${d}`} aria-label={`${day}: начало перерыва`} defaultValue={h?.break_start != null ? clock(h.break_start) : ""} className={time} />–<input type="time" name={`be_${d}`} aria-label={`${day}: конец перерыва`} defaultValue={h?.break_end != null ? clock(h.break_end) : ""} className={time} /></div>
            </div>);
        })}
      </div>
    </ActionForm>
  );
}

export default async function Schedule() {
  await requireAdmin();
  const { masters, schedule, timeOff } = await loadContent();
  const salon = schedule.filter((s) => !s.master_id), who = new Map(masters.map((m) => [m.id, t(m.name, "ru")])), upcoming = timeOff.filter((o) => o.date_to >= today());
  return (
    <>
      <Title>Расписание</Title>
      <Panel title="График салона"><Week own={salon} salon={salon} /></Panel>
      <Panel title="Мастера">{masters.map((m) => { const own = schedule.filter((s) => s.master_id === m.id); return <Row key={m.id} title={who.get(m.id)!} off={!m.active} note={own.length ? `Свой график: ${own.filter((o) => o.is_working).map((o) => weekdaysShort.ru[o.weekday - 1]).join(", ")}` : "По графику салона"}><Week master={m.id} own={own} salon={salon} /></Row>; })}</Panel>
      <Panel title="Выходные и отпуска">
        <ActionForm action={addTimeOff} submit="Добавить" resetOnOk className="mb-6"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Select label="Кто" name="master_id" options={[["", "Весь салон"], ...masters.map((m) => [m.id, who.get(m.id)!] as [string, string])]} /><Field label="С" name="from" type="date" min={today()} required /><Field label="По" name="to" type="date" min={today()} /><Field label="Причина" name="reason" placeholder="Отпуск" maxLength={120} /></div></ActionForm>
        {!upcoming.length && <p className="text-muted">Ближайших выходных нет.</p>}
        {upcoming.map((o) => { const label = `${o.master_id ? who.get(o.master_id) : "Весь салон"}, ${longDate(o.date_from, "ru")}${o.date_to !== o.date_from ? ` – ${longDate(o.date_to, "ru")}` : ""}`; return <div key={o.id} className="flex flex-wrap items-center justify-between gap-4 border-t border-ivory/12 pb-3"><p className="pt-3">{label}{o.reason && <span className="text-muted">, {o.reason}</span>}</p><RemoveButton table="time_off" id={o.id} what={label} /></div>; })}
      </Panel>
    </>
  );
}
