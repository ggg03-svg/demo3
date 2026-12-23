"use client";
import { usePathname } from "next/navigation";
import { defaultLocale, isLocale } from "@/config/site";
import { dict } from "@/i18n";
import { TLink } from "@/components/motion/Transition";

export default function NotFound() {
  const seg = usePathname().split("/")[1];
  const locale = isLocale(seg) ? seg : defaultLocale, d = dict(locale);
  return (
    <section className="gutter grid min-h-svh content-center justify-items-start gap-7 pt-24">
      <h1 className="display-lg max-w-[10ch]">{d.notFound.title}</h1>
      <p className="lead max-w-md text-ivory/80">{d.notFound.text}</p>
      <div className="flex flex-wrap gap-3"><TLink href={`/${locale}`} className="btn btn-gold">{d.booking.home}</TLink><TLink href={`/${locale}/booking`} className="btn btn-line">{d.common.book}</TLink></div>
    </section>
  );
}
