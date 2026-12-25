import Link from "next/link";
import { requireAdmin } from "@/server/auth";
import { listBookings, statusLabels, type Status } from "@/server/bookings";
import { loadContent, t } from "@/server/content";
import { clock, longDate, price, today } from "@/lib/format";
import { ActionForm, Field, Select, StatusSelect } from "@/components/admin/ui";
import { Title } from "@/components/admin/blocks";
import { syncNow } from "../actions";

export default async function Bookings({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const p = await searchParams, filtered = Object.keys(p).length > 0;
  const f = { from: valid(p.from) ?? (filtered ? undefined : today()), to: valid(p.to), status: p.status, master: p.master, q: p.q?.slice(0, 60) };
  const [rows, { masters }] = await Promise.all([listBookings(f), loadContent()]);
  const options = Object.entries(statusLabels) as [Status, string][];
  const query = new URLSearchParams(Object.entries(f).filter((x): x is [string, string] => !!x[1])).toString();
  return (
    <>
      <Title aside={<div className="flex flex-wrap items-center gap-4"><a href={`/admin/export?${query}`} className="link py-1">Скачать CSV</a><ActionForm action={syncNow} submit="Отправить в Google Sheets" inline /></div>}>Записи</Title>
      <form className="mb-7 grid items-end gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <Field label="С даты" name="from" type="date" value={f.from} /><Field label="По дату" name="to" type="date" value={f.to} />
        <Select label="Статус" name="status" value={f.status} options={[["", "Все"], ...options]} />
        <Select label="Мастер" name="master" value={f.master} options={[["", "Все"], ...masters.map((m) => [m.id, t(m.name, "ru")] as [string, string])]} />
        <Field label="Имя, телефон или номер" name="q" value={f.q} />
        <div className="flex gap-4"><button className="rounded-md border border-gold px-5 py-2 text-gold hover:bg-gold hover:text-black">Показать</button><Link href="/admin?from=" className="py-2 text-muted hover:text-ivory">Все</Link></div>
      </form>
      {!rows.length ? <p className="rounded-lg bg-charcoal p-8 text-ivory/80">Записей по этому фильтру нет. Новые заявки с сайта появятся здесь.</p> : (
        <div className="overflow-x-auto"><table className="w-full min-w-[60rem] text-left">
          <thead className="text-sm text-muted"><tr>{["Визит", "Клиент", "Услуга", "Мастер", "Стоимость", "Статус", "Заявка"].map((h) => <th key={h} className="border-b border-ivory/15 py-2 pr-4 font-normal">{h}</th>)}</tr></thead>
          <tbody>{rows.map((b) => (
            <tr key={b.id} className="border-b border-ivory/10 align-top [&>td]:py-4 [&>td]:pr-4">
              <td className="whitespace-nowrap"><span className="block text-lg font-medium">{clock(b.start_min)}–{clock(b.end_min)}</span><Link href={`/admin/calendar?date=${b.date}`} className="text-muted hover:text-gold">{longDate(b.date, "ru")}</Link></td>
              <td><span className="block font-medium">{b.customer_name}</span><a href={`tel:${b.phone}`} className="text-gold">{b.phone}</a>{b.comment && <span className="mt-1 block max-w-64 text-sm break-words text-ivory/75">{b.comment}</span>}</td>
              <td>{b.service_name}</td><td>{b.master_name}</td><td className="whitespace-nowrap">{b.price ? price(b.price) : "по запросу"}</td>
              <td><StatusSelect id={b.id} status={b.status} options={options} /></td>
              <td className="text-sm text-muted"><span className="block whitespace-nowrap">ZH-{b.number}</span><span className="block whitespace-nowrap">{b.created_at}</span>{b.sheet_error && !b.sheet_synced_at && <span className="text-rust" title={b.sheet_error}>не в таблице</span>}</td>
            </tr>))}</tbody>
        </table></div>
      )}
    </>
  );
}
const valid = (d?: string) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) ? d : undefined);
