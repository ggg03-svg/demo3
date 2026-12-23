import type { Metadata } from "next";
import { defaultLocale, isLocale, locales, localeTags, site, type Locale } from "@/config/site";
import { notFound } from "next/navigation";
import { dict } from "@/i18n";
import type { SiteContent } from "@/server/content";
import { t } from "@/server/content";
import { clock } from "./format";

export type LocaleParams = { params: Promise<{ locale: string }> };
export async function getLocale(params: Promise<{ locale: string }>): Promise<Locale> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return locale;
}

export function meta(locale: Locale, path: string, title: string, description: string, image = "/images/og.jpg"): Metadata {
  const alt = (l: string) => `${site.url}/${l}${path}`;
  return {
    title: `${title} | ${site.brand}`,
    description,
    alternates: { canonical: alt(locale), languages: { ...Object.fromEntries(locales.map((l) => [localeTags[l], alt(l)])), "x-default": alt(defaultLocale) } },
    openGraph: { type: "website", siteName: site.brand, title, description, url: alt(locale), locale: localeTags[locale].replace("-", "_"), images: [{ url: image }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
export const pageMeta = (page: keyof ReturnType<typeof dict>["seo"], path: string) => async ({ params }: LocaleParams) => {
  const locale = await getLocale(params);
  const [title, description] = dict(locale).seo[page];
  return meta(locale, path, title, description);
};

export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

const dayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export function salonLd(locale: Locale, c: SiteContent) {
  const { contacts } = site;
  const from = c.services.map((s) => s.price).filter(Boolean).sort((a, b) => a - b)[0];
  return {
    "@context": "https://schema.org",
    "@type": ["BeautySalon", "LocalBusiness"],
    "@id": `${site.url}/#salon`,
    name: site.brand,
    url: `${site.url}/${locale}`,
    image: `${site.url}/images/og.jpg`,
    description: dict(locale).seo.home[1],
    ...(from ? { priceRange: `от ${from} ₸` } : {}),
    paymentAccepted: site.payment.ru.join(", "),
    amenityFeature: site.amenities[locale].map((name) => ({ "@type": "LocationFeatureSpecification", name, value: true })),
    currenciesAccepted: "KZT",
    areaServed: { "@type": "City", name: locale === "kk" ? "Алматы" : "Алматы" },
    address: { "@type": "PostalAddress", addressLocality: "Алматы", addressCountry: "KZ", ...(contacts.placeholder ? {} : { streetAddress: contacts.address[locale] }) },
    // placeholder contacts are never handed to search engines
    ...(contacts.placeholder ? {} : {
      telephone: contacts.phone,
      geo: { "@type": "GeoCoordinates", latitude: contacts.geo.lat, longitude: contacts.geo.lng },
      ...(contacts.instagram ? { sameAs: [`https://www.instagram.com/${contacts.instagram}`] } : {}),
    }),
    openingHoursSpecification: c.hours.filter((h) => h.is_working).map((h) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: dayNames[h.weekday - 1], opens: clock(h.start_min), closes: clock(h.end_min) })),
    hasOfferCatalog: {
      "@type": "OfferCatalog", name: dict(locale).services.title,
      itemListElement: c.categories.map((cat) => ({ "@type": "OfferCatalog", name: t(cat.name, locale), url: `${site.url}/${locale}/services#${cat.id}` })),
    },
    potentialAction: { "@type": "ReserveAction", target: `${site.url}/${locale}/booking` },
  };
}
export const crumbs = (locale: Locale, items: [string, string][]) => ({
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: [[dict(locale).nav.home, ""] as [string, string], ...items].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${site.url}/${locale}${path}` })),
});
