import { site, type Locale } from "@/config/site";
import type { Dictionary } from "@/i18n";
import { hoursText } from "@/lib/hours";
import { whatsappUrl } from "@/lib/format";
import type { DayHours } from "@/server/content";
import { TLink } from "@/components/motion/Transition";

export function Footer({ locale, d, hours }: { locale: Locale; d: Dictionary; hours: DayHours[] }) {
  const c = site.contacts;
  return (
    <footer className="relative overflow-hidden bg-charcoal pt-16 pb-28 sm:pb-8">
      <div className="gutter grid gap-12 md:grid-cols-[2fr_1fr_1fr]">
        <p className="serif display-sm max-w-md text-ivory">{d.hero.sub}</p>
        <nav aria-label={d.footer.nav} className="grid grid-cols-2 gap-x-6 self-start md:grid-cols-1">
          {(["services", "prices", "masters", "portfolio", "about", "contacts"] as const).map((p) => (
            <TLink key={p} href={`/${locale}/${p}`} className="py-1.5 text-ivory/75 transition-colors hover:text-gold">{d.nav[p]}</TLink>
          ))}
        </nav>
        <div className="grid content-start gap-1.5 text-ivory/75">
          <p>{c.city[locale]}</p>
          <p>{hoursText(hours, locale, d).join(", ")}</p>
          <a className="py-1.5 hover:text-gold" href={`tel:${c.phone.replace(/[^+\d]/g, "")}`}>{c.phone}</a>
          <a className="py-1.5 hover:text-gold" href={whatsappUrl()} target="_blank" rel="noopener">WhatsApp</a>
          {c.instagram && <a className="py-1.5 hover:text-gold" href={`https://www.instagram.com/${c.instagram}`} target="_blank" rel="noopener">Instagram</a>}
        </div>
      </div>
      <p aria-hidden className="serif mt-14 text-center text-[clamp(3.5rem,19vw,22rem)] uppercase leading-[0.78] tracking-[-0.03em] text-graphite select-none">{site.brandShort}</p>
      <div className="gutter mt-10 flex flex-wrap justify-between gap-x-8 gap-y-2 text-sm text-muted">
        <p>© {new Date().getFullYear()} {site.brand}. {d.footer.rights}</p>
        {c.placeholder && <p>{d.common.demo}</p>}
      </div>
    </footer>
  );
}
