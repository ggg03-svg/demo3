import "server-only";
import { z } from "zod";
import { site, locales } from "@/config/site";
import { clock, normalizePhone } from "@/lib/format";
import { db, errorCode, type Db } from "./db";

export const statuses = ["new", "confirmed", "completed", "cancelled", "no_show"] as const;
export type Status = (typeof statuses)[number];
export type Booking = {
  id: string; number: number; created_at: string; customer_name: string; phone: string; comment: string;
  service_id: string | null; service_name: string; master_id: string | null; master_name: string; price: number;
  date: string; start_min: number; end_min: number; status: Status; sheet_synced_at: string | null; sheet_error: string | null;
};

const COLUMNS = `id, number::int as number, to_char(created_at at time zone 'UTC' + interval '5 hours', 'YYYY-MM-DD HH24:MI') as created_at,
  customer_name, phone, comment, service_id, service_name, master_id, master_name, price, date::text as date, start_min, end_min, status,
  sheet_synced_at::text as sheet_synced_at, sheet_error`;

const slug = z.string().regex(/^[a-z0-9-]{1,60}$/);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((d) => !Number.isNaN(Date.parse(d)));

export const availabilityInput = z.object({ service: slug, master: slug.nullish(), date });
export const bookingInput = z.object({
  key: z.uuid(),
  service: slug,
  master: slug.nullish(),
  date,
  start: z.number().int().min(0).max(1439),
  name: z.string().trim().min(2).max(80),
  phone: z.string().max(40).transform(normalizePhone).pipe(z.string()),
  comment: z.string().trim().max(600).default(""),
  locale: z.enum(locales),
});

const b = site.booking;

export async function slotsFor(service: string, master: string | null, day: string, conn?: Db) {
  const { query } = conn ?? (await db());
  const rows = await query<{ start_min: number }>(
    "select distinct start_min from free_slots($1, $2, $3::date, $4, $5) order by 1",
    [service, master, day, b.slotStep, b.leadMinutes]);
  return rows.map((r) => r.start_min);
}

/** Free-slot count per day for a whole range, to grey out full days in the calendar. */
export async function openDays(service: string, master: string | null, from: string, conn?: Db) {
  const { query } = conn ?? (await db());
  const rows = await query<{ day: string }>(
    `select d.day::date::text as day from generate_series($3::date, $3::date + $6::int, interval '1 day') as d(day)
     where exists (select 1 from free_slots($1, $2, d.day::date, $4, $5))`,
    [service, master, from, b.slotStep, b.leadMinutes, b.horizonDays]);
  return rows.map((r) => r.day);
}

export type BookingError = "SLOT_TAKEN" | "DUPLICATE" | "TOO_MANY" | "BAD_SERVICE" | "BAD_DATE";
const known: BookingError[] = ["SLOT_TAKEN", "DUPLICATE", "TOO_MANY", "BAD_SERVICE", "BAD_DATE"];

/** Availability check and insert happen inside one SQL function call, i.e. one transaction. */
export async function createBooking(i: z.output<typeof bookingInput>, conn?: Db): Promise<{ booking: Booking } | { error: BookingError }> {
  const { query } = conn ?? (await db());
  try {
    const [{ id }] = await query<{ id: string }>(
      "select create_booking($1::uuid, $2, $3, $4::date, $5, $6, $7, $8, $9, $10, $11, $12) as id",
      [i.key, i.service, i.master ?? null, i.date, i.start, i.name, i.phone, i.comment, i.locale, b.slotStep, b.leadMinutes, b.horizonDays]);
    const [booking] = await query<Booking>(`select ${COLUMNS} from bookings where id = $1::uuid`, [id]);
    return { booking };
  } catch (e) {
    const code = known.find((k) => errorCode(e).includes(k));
    if (code) return { error: code };
    throw e;
  }
}

export async function listBookings(f: { from?: string; to?: string; status?: string; master?: string; q?: string; limit?: number }) {
  const { query } = await db();
  return query<Booking>(
    `select ${COLUMNS} from bookings
     where ($1::date is null or date >= $1::date) and ($2::date is null or date <= $2::date)
       and ($3::text is null or status = $3) and ($4::text is null or master_id = $4)
       and ($5::text is null or customer_name ilike '%' || $5 || '%' or phone like '%' || $5 || '%' or number::text = $5)
     order by date, start_min limit $6`,
    [f.from || null, f.to || null, f.status || null, f.master || null, f.q || null, f.limit ?? 500]);
}

export async function setStatus(id: string, status: Status) {
  const { query } = await db();
  try {
    await query("update bookings set status = $2, sheet_synced_at = null where id = $1::uuid", [id, status]);
    return { ok: true as const };
  } catch (e) {
    // re-activating a cancelled booking whose time has been taken since
    if (errorCode(e).includes("bookings_no_overlap")) return { ok: false as const };
    throw e;
  }
}

/** Pushes unsent rows to Google Sheets. The database stays the source of truth, so a failure only delays the copy. */
export async function syncSheets(limit = 25): Promise<{ configured: boolean; sent: number; failed: number }> {
  const url = process.env.GOOGLE_SHEETS_WEBHOOK_URL, secret = process.env.GOOGLE_SHEETS_SECRET;
  if (!url || !secret) return { configured: false, sent: 0, failed: 0 };
  const { query } = await db();
  const rows = await query<Booking>(`select ${COLUMNS} from bookings where sheet_synced_at is null order by number limit $1`, [limit]);
  let sent = 0, failed = 0;
  for (const r of rows) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secret, row: sheetRow(r) }),
        signal: AbortSignal.timeout(12_000),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!data?.ok) throw new Error(data?.error ?? `HTTP ${res.status}`);
      // only mark the version that was sent: a status changed meanwhile stays queued
      await query("update bookings set sheet_synced_at = now(), sheet_error = null where id = $1::uuid and status = $2", [r.id, r.status]);
      sent++;
    } catch (e) {
      await query("update bookings set sheet_error = $2 where id = $1::uuid", [r.id, errorCode(e).slice(0, 200)]);
      failed++;
    }
  }
  return { configured: true, sent, failed };
}

export const statusLabels: Record<Status, string> = {
  new: "Новая", confirmed: "Подтверждена", completed: "Завершена", cancelled: "Отменена", no_show: "Не пришёл",
};
export const sheetRow = (r: Booking) => ({
  id: `ZH-${r.number}`, createdAt: r.created_at, name: r.customer_name, phone: r.phone, service: r.service_name,
  master: r.master_name, date: r.date, time: clock(r.start_min), status: statusLabels[r.status], comment: r.comment,
});
