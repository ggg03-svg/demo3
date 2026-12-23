"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { locales, localeLabels } from "@/config/site";
import { changeStatus, logout, remove, type State } from "@/app/admin/actions";
import type { L10n } from "@/server/l10n";

type Action = (s: State, f: FormData) => Promise<State>;
const input = "w-full rounded-md border border-ivory/20 bg-black/40 px-3 py-2 focus:border-gold focus:outline-none";

export function Nav({ email }: { email: string }) {
  const path = usePathname();
  const items = [["/admin", "Записи"], ["/admin/calendar", "Календарь"], ["/admin/services", "Услуги"], ["/admin/masters", "Мастера"], ["/admin/portfolio", "Портфолио"], ["/admin/schedule", "Расписание"], ["/admin/reviews", "Отзывы"], ["/admin/launch", "Запуск"]];
  return (
    <aside className="border-b border-ivory/12 bg-charcoal lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-56 lg:shrink-0 lg:flex-col lg:border-r lg:border-b-0">
      <nav aria-label="Разделы" className="no-scrollbar flex gap-1 overflow-x-auto p-3 lg:flex-col lg:pt-6">
        {items.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className="rounded-md px-3 py-2.5 whitespace-nowrap text-ivory/75 hover:text-ivory aria-[current]:bg-graphite aria-[current]:text-gold">{label}</Link>)}
      </nav>
      <div className="flex items-center justify-between gap-3 px-6 pb-3 text-sm text-muted lg:mt-auto lg:block lg:pb-6">
        <p className="truncate">{email}</p>
        <form action={logout}><button className="py-1 text-gold hover:text-ivory">Выйти</button></form>
      </div>
    </aside>
  );
}

export function ActionForm({ action, children, submit = "Сохранить", className = "", resetOnOk, inline }: { action: Action; children?: ReactNode; submit?: string; className?: string; resetOnOk?: boolean; inline?: boolean }) {
  const [state, run, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok && resetOnOk) ref.current?.reset(); }, [state, resetOnOk]);
  return (
    // onSubmit instead of action={}: React would clear the fields after every save, including a failed one
    <form ref={ref} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); import("react").then((r) => r.startTransition(() => run(f))); }} className={className}>
      {children}
      <div className={`flex flex-wrap items-center gap-4 ${inline ? "" : "mt-5"}`}>
        <button disabled={pending} className="rounded-md bg-gold px-5 py-2.5 font-medium text-black transition-colors hover:bg-ivory disabled:opacity-50">{pending ? "Сохраняем" : submit}</button>
        {state && <p role="status" className={state.ok ? "text-gold" : "text-rust"}>{state.message}</p>}
      </div>
    </form>
  );
}

export function RemoveButton({ table, id, what }: { table: string; id: string; what: string }) {
  const [state, run, pending] = useActionState(remove as Action, null);
  return (
    <form action={run} onSubmit={(e) => { if (!confirm(`Удалить «${what}»? Это нельзя отменить.`)) e.preventDefault(); }} className="mt-3 flex flex-wrap items-center gap-3">
      <input type="hidden" name="table" value={table} /><input type="hidden" name="id" value={id} />
      <button disabled={pending} className="py-1 text-rust hover:text-ivory">Удалить</button>
      {state && !state.ok && <p role="alert" className="text-rust">{state.message}</p>}
    </form>
  );
}

export function StatusSelect({ id, status, options }: { id: string; status: string; options: [string, string][] }) {
  const [state, run, pending] = useActionState(changeStatus as Action, null);
  const form = useRef<HTMLFormElement>(null);
  const tone: Record<string, string> = { new: "border-gold text-gold", confirmed: "border-ivory/60 text-ivory", completed: "border-ivory/25 text-muted", cancelled: "border-rust/60 text-rust", no_show: "border-rust/60 text-rust" };
  return (
    <form ref={form} action={run}>
      <input type="hidden" name="id" value={id} />
      <select key={status + (state?.message ?? "")} name="status" aria-label="Статус" defaultValue={status} disabled={pending} onChange={() => form.current?.requestSubmit()} className={`rounded-md border bg-charcoal px-2.5 py-2 ${tone[status]}`}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      {state && !state.ok && <p role="alert" className="mt-1 max-w-44 text-sm text-rust">{state.message}</p>}
    </form>
  );
}

export const Field = ({ label, name, value, type = "text", ...p }: { label: string; name: string; value?: string | number } & Omit<React.ComponentProps<"input">, "value">) => (
  <label className="block"><span className="mb-1 block text-sm text-muted">{label}</span><input name={name} type={type} defaultValue={value} className={input} {...p} /></label>
);
export const Check = ({ label, name, on, value }: { label: string; name: string; on?: boolean; value?: string }) => (
  <label className="flex cursor-pointer items-center gap-2.5 py-1"><input type="checkbox" name={name} value={value} defaultChecked={on} className="size-4.5 shrink-0 accent-gold" />{label}</label>
);
export const Select = ({ label, name, value, options }: { label: string; name: string; value?: string; options: [string, string][] }) => (
  <label className="block"><span className="mb-1 block text-sm text-muted">{label}</span><select name={name} defaultValue={value} className={input}>{options.map(([v, l]) => <option key={v} value={v} className="bg-graphite">{l}</option>)}</select></label>
);
/** One field per site language. */
export const L10nField = ({ label, name, value, long }: { label: string; name: string; value?: L10n; long?: boolean }) => (
  <div className="grid gap-3 sm:grid-cols-2">
    {locales.map((l) => (
      <label key={l} className="block"><span className="mb-1 block text-sm text-muted">{label}, {localeLabels[l].toLowerCase()}.</span>
        {long ? <textarea name={`${name}_${l}`} rows={3} defaultValue={value?.[l]} lang={l} className={input} /> : <input name={`${name}_${l}`} defaultValue={value?.[l]} lang={l} className={input} />}
      </label>
    ))}
  </div>
);
export function ImageField({ value, label = "Фотография" }: { value?: string; label?: string }) {
  const [preview, setPreview] = useState("");
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  return (
    <div className="flex items-end gap-4">
      <div className="relative h-28 w-22 shrink-0 overflow-hidden rounded-md bg-graphite">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : value ? <Image src={value} alt="" fill sizes="88px" className="object-cover" /> : null}
      </div>
      <input type="hidden" name="image" value={value ?? ""} />
      <label className="block min-w-0"><span className="mb-1 block text-sm text-muted">{label}, до 8 МБ</span>
        <input type="file" name="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(e) => { const x = e.target.files?.[0]; setPreview(x ? URL.createObjectURL(x) : ""); }}
          className="w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-graphite file:px-4 file:py-2.5 file:text-ivory" /></label>
    </div>
  );
}
