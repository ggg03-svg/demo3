import { after, NextResponse, type NextRequest } from "next/server";
import { bookingInput, createBooking, syncSheets } from "@/server/bookings";
import { allow, clientIp } from "@/server/limit";

export async function POST(req: NextRequest) {
  if (!allow(`book:${clientIp(req.headers)}`, 8, 60_000)) return NextResponse.json({ error: "RATE" }, { status: 429 });
  const body = await req.json().catch(() => null);
  if (body?.website) return NextResponse.json({ error: "BAD_INPUT" }, { status: 400 }); // honeypot
  const input = bookingInput.safeParse(body);
  if (!input.success) return NextResponse.json({ error: "BAD_INPUT", fields: input.error.issues.map((i) => i.path.join(".")) }, { status: 400 });

  try {
    const res = await createBooking(input.data);
    if ("error" in res) return NextResponse.json({ error: res.error }, { status: 409 });
    // the visitor does not wait for Google; anything unsent stays queued and is retried on the next booking
    after(() => syncSheets().catch((e) => console.error("sheets sync", e)));
    const b = res.booking;
    return NextResponse.json({ booking: { number: b.number, service: b.service_name, master: b.master_name, date: b.date, start: b.start_min, price: b.price } }, { status: 201 });
  } catch (e) {
    console.error("booking failed", e);
    return NextResponse.json({ error: "NETWORK" }, { status: 500 });
  }
}
