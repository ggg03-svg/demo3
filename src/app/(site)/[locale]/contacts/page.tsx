import { dict } from "@/i18n";
import { site } from "@/config/site";
import { hoursText } from "@/lib/hours";
import { crumbs, getLocale, JsonLd, pageMeta, type LocaleParams } from "@/lib/seo";
import { getContent } from "@/server/content";
import { SplitLines } from "@/components/motion/effects";
import { TLink } from "@/components/motion/Transition";
import { ContactDetails, MapCard } from "@/components/site/ContactBlock";

export const generateMetadata = pageMeta("contacts", "/contacts");

export default async function Contacts({ params }: LocaleParams) {
  const locale = await getLocale(params);
  const d = dict(locale), c = await getContent();
  return (
    <div className="grid lg:min-h-svh lg:grid-cols-2">
      <div className="gutter pt-[calc(var(--header)+7vh)] pb-16">
        <SplitLines as="h1" className="display-lg">{d.contacts.title}</SplitLines>
        <p className="lead mt-5 mb-12 text-gold">{d.contacts.lead}</p>
        <ContactDetails locale={locale} d={d} hours={hoursText(c.hours, locale, d)} />
        {site.contacts.placeholder && <p className="mt-5 text-sm text-muted">{d.common.demo}</p>}
        <TLink href={`/${locale}/booking`} className="btn btn-gold mt-10">{d.common.book}</TLink>
      </div>
      <MapCard d={d} className="min-h-[70svh] lg:min-h-0" />
      <JsonLd data={crumbs(locale, [[d.nav.contacts, "/contacts"]])} />
    </div>
  );
}
