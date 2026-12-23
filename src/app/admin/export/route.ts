import type { NextRequest } from "next/server";
import { getAdmin } from "@/server/auth";
import { listBookings, sheetRow } from "@/server/bookings";

// a leading = + - @ would run as a formula in Excel; phones keep their plus because they are quoted text
const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replaceAll('"', '""')}"`;

export async function GET(req: NextRequest) {
  if (!(await getAdmin())) return new Response("Forbidden", { status: 403 });
  const q = Object.fromEntries(req.nextUrl.searchParams), date = (d?: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d ?? "") ? d : undefined);
  const rows = (await listBookings({ from: date(q.from), to: date(q.to), status: q.status, master: q.master, q: q.q, limit: 10_000 })).map(sheetRow);
  const head = ["ID заявки", "Дата создания", "Имя клиента", "Телефон", "Услуга", "Мастер", "Дата записи", "Время", "Статус", "Комментарий"];
  const csv = "\uFEFF" + [head, ...rows.map((r) => [r.id, r.createdAt, r.name, r.phone, r.service, r.master, r.date, r.time, r.status, r.comment])].map((r) => r.map(cell).join(";")).join("\r\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="bookings.csv"', "Cache-Control": "no-store" } });
}
