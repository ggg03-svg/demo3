import type { Locale } from "@/config/site";
import type { Dictionary } from "@/i18n";
import type { DayHours } from "@/server/content";
import { clock, weekdaysShort } from "./format";

/** Salon-wide schedule as short lines; equal neighbouring days are merged: "Пн-Пт 10:00-21:00". */
export function hoursText(hours: DayHours[], locale: Locale, d: Dictionary): string[] {
  const days = [1, 2, 3, 4, 5, 6, 7].map((w) => {
    const h = hours.find((x) => x.weekday === w);
    return h?.is_working ? `${clock(h.start_min)}–${clock(h.end_min)}` : d.contacts.closed;
  });
  if (days.every((x) => x === days[0])) return [`${d.contacts.daily} ${days[0]}`];
  const out: string[] = [];
  for (let i = 0; i < 7; ) {
    let j = i;
    while (j < 6 && days[j + 1] === days[i]) j++;
    const w = weekdaysShort[locale];
    out.push(`${w[i]}${j > i ? `–${w[j]}` : ""} ${days[i]}`);
    i = j + 1;
  }
  return out;
}
