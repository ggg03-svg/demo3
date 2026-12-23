"use server";
import { revalidatePath, updateTag } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { locales } from "@/config/site";
import { parseClock } from "@/lib/format";
import { requireAdmin, signIn, signOut } from "@/server/auth";
import { setStatus, statuses, syncSheets } from "@/server/bookings";
import { CONTENT_TAG } from "@/server/content";
import { db, errorCode } from "@/server/db";
import { allow, clientIp } from "@/server/limit";
import { removeImage, storeImage, UploadError } from "@/server/media";

export type State = { ok: boolean; message: string } | null;
class Invalid extends Error {}

/** Every mutation goes through here: checks the admin, reports readable errors, refreshes the public site. */
async function run(message: string, fn: () => Promise<string | void>): Promise<State> {
  await requireAdmin();
  try {
    const custom = await fn();
    updateTag(CONTENT_TAG);
    revalidatePath("/", "layout");
    return { ok: true, message: custom ?? message };
  } catch (e) {
    if (e instanceof Invalid || e instanceof UploadError) return { ok: false, message: e.message };
    const text = errorCode(e);
    if (text.includes("foreign key")) return { ok: false, message: "Сначала удалите или перенесите всё, что здесь лежит" };
    if (text.includes("check constraint")) return { ok: false, message: "Проверьте значения: время начала должно быть раньше конца" };
    console.error("admin action", e);
    return { ok: false, message: "Не удалось сохранить. Попробуйте ещё раз" };
  }
}

const str = (f: FormData, k: string, max = 2000) => String(f.get(k) ?? "").trim().slice(0, max);
const int = (f: FormData, k: string, min: number, max: number, label: string) => {
  const n = Number(str(f, k).replace(/\s/g, "") || NaN);
  if (!Number.isInteger(n) || n < min || n > max) throw new Invalid(`${label}: число от ${min} до ${max}`);
  return n;
};
const flag = (f: FormData, k: string) => f.get(k) === "on";
/** name_ru, name_kk... -> {"ru": "...", "kk": "..."}; Russian is the required fallback */
const l10n = (f: FormData, k: string, label?: string) => {
  const v = Object.fromEntries(locales.map((l) => [l, str(f, `${k}_${l}`)]).filter(([, x]) => x));
  if (label && !v.ru) throw new Invalid(`Заполните поле «${label}» на русском`);
  return JSON.stringify(v);
};
const map: Record<string, string> = Object.fromEntries("а-a б-b в-v г-g д-d е-e ё-e ж-zh з-z и-i й-y к-k л-l м-m н-n о-o п-p р-r с-s т-t у-u ф-f х-h ц-c ч-ch ш-sh щ-sch ы-y э-e ю-yu я-ya ә-a ғ-g қ-k ң-n ө-o ұ-u ү-u һ-h і-i".split(" ").map((p) => p.split("-")));
const slug = (json: string) => {
  const base = [...String(JSON.parse(json).ru).toLowerCase()].map((c) => map[c] ?? c).join("").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  return `${base || "item"}-${Math.random().toString(36).slice(2, 6)}`;
};
/** A new file wins, otherwise the current image stays. Returns what to delete once the row is saved. */
async function image(f: FormData, required = false) {
  const file = f.get("file"), current = str(f, "image");
  if (file instanceof File && file.size > 0) return { ...(await storeImage(file)), old: current };
  if (required && !current) throw new Invalid("Выберите фотографию");
  return { url: current, width: null, height: null, old: "" };
}

// ---------------------------------------------------------------- session
export async function login(_: State, f: FormData): Promise<State> {
  if (!allow(`login:${clientIp(await headers())}`, 6, 10 * 60_000)) return { ok: false, message: "Слишком много попыток. Подождите 10 минут" };
  if (!(await signIn(str(f, "email", 200), String(f.get("password") ?? "")))) return { ok: false, message: "Неверная почта или пароль" };
  redirect("/admin");
}
export async function logout() {
  await signOut();
  redirect("/admin/login");
}

// ---------------------------------------------------------------- bookings
export async function changeStatus(_: State, f: FormData): Promise<State> {
  return run("Статус обновлён", async () => {
    const { id, status } = z.object({ id: z.uuid(), status: z.enum(statuses) }).parse({ id: f.get("id"), status: f.get("status") });
    if (!(await setStatus(id, status)).ok) throw new Invalid("Это время уже занято другой записью");
    await syncSheets(5).catch((e) => console.error("sheets sync", e));
  });
}
export async function syncNow(): Promise<State> {
  return run("", async () => {
    const r = await syncSheets(200);
    if (!r.configured) throw new Invalid("Google Sheets не подключён: задайте GOOGLE_SHEETS_WEBHOOK_URL и GOOGLE_SHEETS_SECRET");
    if (r.failed) throw new Invalid(`Отправлено: ${r.sent}, с ошибкой: ${r.failed}`);
    return r.sent ? `Отправлено заявок: ${r.sent}` : "Все заявки уже в таблице";
  });
}

// ---------------------------------------------------------------- catalogue
export async function saveCategory(_: State, f: FormData): Promise<State> {
  return run("Категория сохранена", async () => {
    const name = l10n(f, "name", "Название"), img = await image(f), id = str(f, "id") || slug(name);
    await (await db()).query(
      `insert into categories (id, name, description, image, sort, active) values ($1, $2::text::jsonb, $3::text::jsonb, $4, $5, $6)
       on conflict (id) do update set name = excluded.name, description = excluded.description, image = excluded.image, sort = excluded.sort, active = excluded.active`,
      [id, name, l10n(f, "description"), img.url, int(f, "sort", 0, 999, "Порядок"), flag(f, "active")]);
    await removeImage(img.old);
  });
}
export async function saveService(_: State, f: FormData): Promise<State> {
  return run("Услуга сохранена", async () => {
    const name = l10n(f, "name", "Название"), img = await image(f), id = str(f, "id") || slug(name), { query } = await db();
    await query(
      `with s as (
         insert into services (id, category_id, name, description, price, price_from, duration_min, image, popular, active, sort)
         values ($1, $2, $3::text::jsonb, $4::text::jsonb, $5, $6, $7, $8, $9, $10, $11)
         on conflict (id) do update set category_id = excluded.category_id, name = excluded.name, description = excluded.description, price = excluded.price,
           price_from = excluded.price_from, duration_min = excluded.duration_min, image = excluded.image, popular = excluded.popular, active = excluded.active, sort = excluded.sort
         returning id)
       select id from s`,
      [id, str(f, "category_id"), name, l10n(f, "description"), int(f, "price", 0, 10_000_000, "Цена"), flag(f, "price_from"), int(f, "duration_min", 5, 720, "Длительность"),
        img.url, flag(f, "popular"), flag(f, "active"), int(f, "sort", 0, 999, "Порядок")]);
    await link("service_id", "master_id", id, f.getAll("links").map(String));
    await removeImage(img.old);
  });
}
/** Replaces the many-to-many links between masters and services in one statement. */
async function link(own: "service_id" | "master_id", other: "service_id" | "master_id", id: string, others: string[]) {
  await (await db()).query(
    `with gone as (delete from master_services where ${own} = $1 and not (${other} = any($2::text[])))
     insert into master_services (${own}, ${other}) select $1, x from unnest($2::text[]) as x on conflict do nothing`, [id, others]);
}
export async function saveMaster(_: State, f: FormData): Promise<State> {
  return run("Мастер сохранён", async () => {
    const name = l10n(f, "name", "Имя"), img = await image(f), id = str(f, "id") || slug(name);
    await (await db()).query(
      `insert into masters (id, name, role, bio, experience_years, photo, active, sort) values ($1, $2::text::jsonb, $3::text::jsonb, $4::text::jsonb, $5, $6, $7, $8)
       on conflict (id) do update set name = excluded.name, role = excluded.role, bio = excluded.bio, experience_years = excluded.experience_years,
         photo = excluded.photo, active = excluded.active, sort = excluded.sort`,
      [id, name, l10n(f, "role", "Специализация"), l10n(f, "bio"), int(f, "experience_years", 0, 70, "Опыт"), img.url, flag(f, "active"), int(f, "sort", 0, 999, "Порядок")]);
    await link("master_id", "service_id", id, f.getAll("links").map(String));
    await removeImage(img.old);
  });
}

// ---------------------------------------------------------------- portfolio and reviews
export async function saveWorkCategory(_: State, f: FormData): Promise<State> {
  return run("Категория сохранена", async () => {
    const name = l10n(f, "name", "Название");
    await (await db()).query(`insert into portfolio_categories (id, name, sort) values ($1, $2::text::jsonb, $3)
      on conflict (id) do update set name = excluded.name, sort = excluded.sort`, [str(f, "id") || slug(name), name, int(f, "sort", 0, 999, "Порядок")]);
  });
}
export async function saveWork(_: State, f: FormData): Promise<State> {
  return run("Работа сохранена", async () => {
    const title = l10n(f, "title", "Название"), img = await image(f, true), id = str(f, "id"), { query } = await db();
    const v = [str(f, "category_id"), str(f, "master_id") || null, title, l10n(f, "description"), img.url, img.width, img.height, flag(f, "featured"), int(f, "sort", 0, 999, "Порядок")];
    if (id) await query(`update portfolio set category_id = $1, master_id = $2, title = $3::text::jsonb, description = $4::text::jsonb, image = $5,
        width = coalesce($6::int, width), height = coalesce($7::int, height), featured = $8, sort = $9 where id = $10::uuid`, [...v, id]);
    else await query(`insert into portfolio (category_id, master_id, title, description, image, width, height, featured, sort)
        values ($1, $2, $3::text::jsonb, $4::text::jsonb, $5, coalesce($6::int, 1200), coalesce($7::int, 1500), $8, $9)`, v);
    await removeImage(img.old);
  });
}
export async function saveReview(_: State, f: FormData): Promise<State> {
  return run("Отзыв сохранён", async () => {
    const author = str(f, "author", 80), id = str(f, "id");
    if (!author) throw new Invalid("Укажите имя автора");
    const v = [author, l10n(f, "body", "Текст"), l10n(f, "service"), flag(f, "is_demo"), flag(f, "active"), int(f, "sort", 0, 999, "Порядок")];
    const { query } = await db();
    if (id) await query("update reviews set author = $1, body = $2::text::jsonb, service = $3::text::jsonb, is_demo = $4, active = $5, sort = $6 where id = $7::uuid", [...v, id]);
    else await query("insert into reviews (author, body, service, is_demo, active, sort) values ($1, $2::text::jsonb, $3::text::jsonb, $4, $5, $6)", v);
  });
}

const removable = { categories: "image", services: "image", masters: "photo", portfolio: "image", portfolio_categories: null, reviews: null, time_off: null } as const;
export async function remove(_: State, f: FormData): Promise<State> {
  return run("Удалено", async () => {
    const table = z.enum(Object.keys(removable) as [keyof typeof removable]).parse(f.get("table")), col = removable[table];
    // table and column names come from the fixed list above, never from the request
    const [row] = await (await db()).query<{ img: string | null }>(`delete from ${table} where id::text = $1 returning ${col ?? "null"} as img`, [str(f, "id")]);
    if (row?.img) await removeImage(row.img);
  });
}

// ---------------------------------------------------------------- schedule
export async function saveWeek(_: State, f: FormData): Promise<State> {
  return run("Расписание сохранено", async () => {
    const master = str(f, "master_id") || null, { query } = await db();
    if (master && flag(f, "inherit")) {
      await query("delete from weekly_schedule where master_id = $1", [master]);
      return "Мастер работает по графику салона";
    }
    const days = [1, 2, 3, 4, 5, 6, 7].map((d) => {
      const on = flag(f, `on_${d}`), s = parseClock(str(f, `s_${d}`)) ?? 600, e = parseClock(str(f, `e_${d}`)) ?? 1260;
      const bs = parseClock(str(f, `bs_${d}`)), be = parseClock(str(f, `be_${d}`));
      if (s >= e) throw new Invalid("Начало дня должно быть раньше конца");
      if ((bs === null) !== (be === null)) throw new Invalid("Укажите начало и конец перерыва");
      if (bs !== null && be !== null && (bs >= be || bs < s || be > e)) throw new Invalid("Перерыв должен быть внутри рабочего дня");
      return { d, on, s, e, bs, be };
    });
    // one statement, so a week is never half saved
    await query(
      `insert into weekly_schedule (master_id, weekday, is_working, start_min, end_min, break_start, break_end)
       select $1, (x->>'d')::int, (x->>'on')::boolean, (x->>'s')::int, (x->>'e')::int, (x->>'bs')::int, (x->>'be')::int from jsonb_array_elements($2::text::jsonb) as x
       on conflict (master_id, weekday) do update set is_working = excluded.is_working, start_min = excluded.start_min, end_min = excluded.end_min,
         break_start = excluded.break_start, break_end = excluded.break_end`, [master, JSON.stringify(days)]);
  });
}
export async function addTimeOff(_: State, f: FormData): Promise<State> {
  return run("Добавлено", async () => {
    const d = z.string().regex(/^\d{4}-\d{2}-\d{2}$/), from = d.safeParse(f.get("from")), to = d.safeParse(f.get("to") || f.get("from")), master = str(f, "master_id") || null;
    if (!from.success || !to.success || from.data > to.data) throw new Invalid("Проверьте даты: начало не позже конца");
    const { query } = await db();
    await query("insert into time_off (master_id, date_from, date_to, reason) values ($1, $2::date, $3::date, $4)", [master, from.data, to.data, str(f, "reason", 120)]);
    const [{ n }] = await query<{ n: number }>(`select count(*)::int as n from bookings where status in ('new','confirmed') and date between $1::date and $2::date
      and ($3::text is null or master_id = $3)`, [from.data, to.data, master]);
    return n ? `Добавлено. Внимание: в эти дни уже есть записи (${n}), перенесите их` : "Добавлено";
  });
}
