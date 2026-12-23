import { Suspense } from "react";
import { dict } from "@/i18n";
import { getLocale, pageMeta, type LocaleParams } from "@/lib/seo";
import { getContent } from "@/server/content";
import { BookingFlow } from "@/components/booking/BookingFlow";

export const generateMetadata = pageMeta("booking", "/booking");

export default async function Booking({ params }: LocaleParams) {
  const locale = await getLocale(params);
  const d = dict(locale), c = await getContent();
  return (
    <div className="min-h-svh">
      <Suspense fallback={<h1 className="display-md gutter pt-[calc(var(--header)+8vh)]">{d.booking.q[0]}</h1>}><BookingFlow locale={locale} d={d} categories={c.categories} services={c.services} masters={c.masters} works={c.works} /></Suspense>
    </div>
  );
}
