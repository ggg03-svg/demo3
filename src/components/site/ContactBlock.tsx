"use client";
import { useState } from "react";
import { site, type Locale } from "@/config/site";
import type { Dictionary } from "@/i18n";
import { whatsappUrl } from "@/lib/format";
import { Stagger } from "@/components/motion/effects";

const c = site.contacts;
const mapsQuery = encodeURIComponent(c.mapQuery);

export function ContactDetails({ locale, d, hours, className = "" }: { locale: Locale; d: Dictionary; hours: string[]; className?: string }) {
  const rows: [string, React.ReactNode][] = [
    [d.contacts.address, <>{c.city[locale]}<br />{c.address[locale]}</>],
    [d.contacts.phone, <a key="p" className="link" href={`tel:${c.phone.replace(/[^+\d]/g, "")}`}>{c.phone}</a>],
    ["WhatsApp", <a key="w" className="link" href={whatsappUrl()} target="_blank" rel="noopener">{d.contacts.write}</a>],
    ...(c.instagram ? [["Instagram", <a key="i" className="link" href={`https://www.instagram.com/${c.instagram}`} target="_blank" rel="noopener">@{c.instagram}</a>] as [string, React.ReactNode]] : []),
    [d.contacts.hours, hours.map((h) => <span key={h} className="block">{h}</span>)],
    [d.contacts.payment, site.payment[locale].map((x) => <span key={x} className="block">{x}</span>)],
    [d.contacts.extra, site.amenities[locale].join(", ")],
  ];
  return (
    <Stagger as="dl" className={className}>
      {rows.map(([k, v]) => (
        <div key={k} className="grid grid-cols-[8.5rem_1fr] gap-4 border-t border-current/20 py-5 last:border-b">
          <dt className="opacity-70">{k}</dt><dd className="text-lg">{v}</dd>
        </div>
      ))}
    </Stagger>
  );
}

/** Google's iframe is heavy and sets cookies, so it loads only on request. */
export function MapCard({ d, className = "" }: { d: Dictionary; className?: string }) {
  const [on, setOn] = useState(false);
  return (
    <div className={`relative overflow-hidden bg-graphite ${className}`}>
      {on ? (
        <iframe title={d.contacts.map} src={`https://www.google.com/maps?q=${mapsQuery}&z=13&output=embed`} className="absolute inset-0 h-full w-full border-0 [filter:grayscale(1)_invert(.9)_contrast(.85)]" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_50%_55%,#4a3b28,#292522_55%,#191919)] p-6 text-center text-ivory">
          <svg aria-hidden viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full text-gold opacity-25" fill="none" stroke="currentColor">
            {[40, 90, 140, 190, 240].map((y) => <path key={y} d={`M0 ${y + 14} L400 ${y - 14}`} strokeWidth={y === 140 ? 2 : 0.6} />)}
            {[50, 110, 170, 230, 290, 350].map((x) => <path key={x} d={`M${x - 10} 0 L${x + 10} 300`} strokeWidth={x === 230 ? 2 : 0.6} />)}
          </svg>
          <div className="relative grid justify-items-center gap-4">
            <button type="button" className="btn btn-gold" onClick={() => setOn(true)}>{d.contacts.map}</button>
            <p className="text-sm text-ivory/75">{d.contacts.mapNote}</p>
          </div>
        </div>
      )}
      <a href={`https://www.google.com/maps/dir/?api=1&destination=${mapsQuery}`} target="_blank" rel="noopener" className="absolute right-4 bottom-4 bg-black px-4 py-2.5 text-sm text-ivory hover:text-gold">{d.contacts.route}</a>
    </div>
  );
}
