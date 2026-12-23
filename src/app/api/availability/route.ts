import { NextResponse, type NextRequest } from "next/server";
import { today } from "@/lib/format";
import { availabilityInput, openDays, slotsFor } from "@/server/bookings";
import { allow, clientIp } from "@/server/limit";

export const dynamic = "force-dynamic";

/** ?service&master          -> { days: ["2027-01-05", ...] }
 *  ?service&master&date=... -> { slots: [600, 630, ...] }  minutes from midnight */
export async function GET(req: NextRequest) {
  if (!allow(`avail:${clientIp(req.headers)}`, 120, 60_000)) return NextResponse.json({ error: "RATE" }, { status: 429 });
  const q = req.nextUrl.searchParams, date = q.get("date");
  const input = availabilityInput.safeParse({ service: q.get("service"), master: q.get("master"), date: date ?? today() });
  if (!input.success) return NextResponse.json({ error: "BAD_INPUT" }, { status: 400 });
  const { service, master } = input.data;
  const body = date ? { slots: await slotsFor(service, master ?? null, input.data.date) } : { days: await openDays(service, master ?? null, today()) };
  return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
}
