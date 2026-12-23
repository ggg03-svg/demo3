import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { openLocal, type Db } from "@/server/db";
import { bookingInput, createBooking, openDays, slotsFor } from "@/server/bookings";
import { addDays, isoWeekday, normalizePhone, today, whatsappUrl } from "@/lib/format";
import { site } from "@/config/site";

let conn: Db;
// next Wednesday at least a week away: every demo master works
let day = addDays(today(), 7);
while (isoWeekday(day) !== 3) day = addDays(day, 1);

const make = (o: Partial<Parameters<typeof createBooking>[0]> = {}) =>
  createBooking({ key: randomUUID(), service: "cut-women", master: "aliya", date: day, start: 600, name: "Тест", phone: "+77010000001", comment: "", locale: "ru", ...o }, conn);
const count = async () => (await conn.query<{ n: number }>("select count(*)::int as n from bookings"))[0].n;

beforeAll(async () => { conn = await openLocal(); });
beforeEach(async () => { await conn.query("delete from bookings"); await conn.query("delete from time_off"); });

describe("availability", () => {
  it("respects working hours, the break and the service duration", async () => {
    const s = await slotsFor("cut-women", "aliya", day, conn); // 10:00-20:00, break 14:00-15:00, 75 min
    expect(s[0]).toBe(600);
    expect(s).toContain(750); // 12:30-13:45 fits
    expect(s).not.toContain(780); // 13:00-14:15 hits the break
    expect(s).toContain(900);
    expect(Math.max(...s) + 75).toBeLessThanOrEqual(1200);
  });
  it("closes days off, vacations and salon holidays", async () => {
    const monday = addDays(day, 5);
    expect(await slotsFor("cut-women", "aliya", monday, conn)).toEqual([]);
    await conn.query("insert into time_off (master_id, date_from, date_to) values ('aliya', $1::date, $1::date)", [day]);
    expect(await slotsFor("cut-women", "aliya", day, conn)).toEqual([]);
    expect((await slotsFor("mani-gel", "dana", day, conn)).length).toBeGreaterThan(0);
    await conn.query("insert into time_off (master_id, date_from, date_to) values (null, $1::date, $1::date)", [day]);
    expect(await slotsFor("mani-gel", "dana", day, conn)).toEqual([]);
    expect(await openDays("mani-gel", null, today(), conn)).not.toContain(day);
  });
  it("never offers a master who does not do the service, or past time", async () => {
    expect(await slotsFor("cut-women", "timur", day, conn)).toEqual([]);
    expect(await slotsFor("cut-women", "aliya", addDays(today(), -1), conn)).toEqual([]);
  });
});

describe("booking", () => {
  it("lets exactly one of many simultaneous requests win a slot", async () => {
    const res = await Promise.all(Array.from({ length: 12 }, (_, i) => make({ phone: `+7701000010${i % 10}${i}`.slice(0, 13) })));
    expect(res.filter((r) => "booking" in r)).toHaveLength(1);
    expect(res.filter((r) => "error" in r && r.error === "SLOT_TAKEN")).toHaveLength(11);
    expect(await count()).toBe(1);
  });
  it("rejects a partial overlap, frees the slot on cancel", async () => {
    const a = await make();
    expect("booking" in a).toBe(true);
    expect(await make({ start: 660, phone: "+77010000002" })).toEqual({ error: "SLOT_TAKEN" }); // 11:00 inside 10:00-11:15
    await conn.query("update bookings set status = 'cancelled'");
    expect("booking" in (await make({ start: 660, phone: "+77010000002" }))).toBe(true);
  });
  it("the constraint holds even when code bypasses the function", async () => {
    await make();
    await expect(conn.query(`insert into bookings (idempotency_key, customer_name, phone, service_name, master_id, master_name, price, date, start_min, end_min)
      values (gen_random_uuid(), 'Имя', '+77010000009', 'x', 'aliya', 'x', 1, $1::date, 610, 620)`, [day])).rejects.toThrow(/bookings_no_overlap/);
  });
  it("returns the same booking when a request is retried", async () => {
    const key = randomUUID();
    const [a, b] = [await make({ key }), await make({ key })];
    expect("booking" in a && "booking" in b && a.booking.id === b.booking.id).toBe(true);
    expect(await count()).toBe(1);
  });
  it("blocks duplicates and floods from one phone", async () => {
    await make();
    expect(await make({ service: "mani-gel", master: "dana" })).toEqual({ error: "DUPLICATE" });
    for (const [i, start] of [[1, 720], [2, 900], [3, 990], [4, 1080]]) expect("booking" in (await make({ start })), String(i)).toBe(true);
    expect(await make({ start: 600, date: addDays(day, 1) })).toEqual({ error: "TOO_MANY" });
  });
  it("assigns a free specialist when none is chosen", async () => {
    const a = await make({ service: "hair-botox", master: null, start: 660 });
    const b = await make({ service: "hair-botox", master: null, start: 660, phone: "+77010000002" });
    const c = await make({ service: "hair-botox", master: null, start: 660, phone: "+77010000003" });
    expect(new Set([a, b].map((r) => ("booking" in r ? r.booking.master_id : "")))).toEqual(new Set(["aliya", "marina"]));
    expect(c).toEqual({ error: "SLOT_TAKEN" });
  });
  it("refuses off-grid times, far dates and unknown services", async () => {
    expect(await make({ start: 607 })).toEqual({ error: "SLOT_TAKEN" });
    expect(await make({ date: addDays(today(), 400) })).toEqual({ error: "BAD_DATE" });
    expect(await make({ service: "nope" })).toEqual({ error: "BAD_SERVICE" });
  });
});

describe("input", () => {
  it("normalises Kazakhstan phones", () => {
    expect(normalizePhone("8 (701) 123-45-67")).toBe("+77011234567");
    expect(normalizePhone("701 123 45 67")).toBe("+77011234567");
    expect(normalizePhone("+7 701 123 45 67")).toBe("+77011234567");
    expect(normalizePhone("12345")).toBeNull();
  });
  it("validates the request body", () => {
    const ok = { key: randomUUID(), service: "a", date: day, start: 600, name: "Аружан", phone: "87011234567", locale: "kk" };
    expect(bookingInput.parse(ok).phone).toBe("+77011234567");
    for (const bad of [{ phone: "123" }, { name: "A" }, { date: "2026-13-40" }, { service: "a'; drop" }, { locale: "xx" }])
      expect(bookingInput.safeParse({ ...ok, ...bad }).success, JSON.stringify(bad)).toBe(false);
  });
  it("builds the exact WhatsApp message", () => {
    const u = new URL(whatsappUrl({ name: "Аня & Ко", service: "Маникюр", master: "Дана", date: "5 мая 2027", time: "10:00", phone: "+77011234567" }));
    expect(u.pathname).toBe("/" + site.contacts.whatsapp);
    expect(u.searchParams.get("text")).toBe(
      "Здравствуйте! Хочу записаться в ваш салон.\nИмя: Аня & Ко\nУслуга: Маникюр\nМастер: Дана\nДата: 5 мая 2027\nВремя: 10:00\nТелефон: +77011234567");
  });
});
