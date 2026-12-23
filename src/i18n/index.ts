import { site, type Locale } from "@/config/site";
import { kk } from "./kk";
import { ru, type Dictionary } from "./ru";

export type { Dictionary };
const dictionaries: Record<Locale, Dictionary> = { ru, kk };

/** Copy mentions the demo brand by name; swap it for whatever is set in the config. */
const branded = (d: Dictionary): Dictionary => JSON.parse(JSON.stringify(d).replaceAll("LUMÉ", JSON.stringify(site.brandShort).slice(1, -1)));
const cache = new Map<Locale, Dictionary>();

export function dict(locale: Locale): Dictionary {
  if (!cache.has(locale)) cache.set(locale, branded(dictionaries[locale]));
  return cache.get(locale)!;
}
