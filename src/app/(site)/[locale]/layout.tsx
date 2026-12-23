import type { Metadata, Viewport } from "next";
import "@/styles/globals.css";
import { cormorant, manrope } from "@/app/fonts";
import { locales, localeTags, site } from "@/config/site";
import { dict } from "@/i18n";
import { getLocale, JsonLd, salonLd } from "@/lib/seo";
import { getContent } from "@/server/content";
import { TransitionProvider } from "@/components/motion/Transition";
import { Cursor } from "@/components/motion/effects";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { DotField } from "@/components/site/DotField";
import { DemoMark } from "@/components/site/DemoMark";

export const metadata: Metadata = { metadataBase: new URL(site.url), applicationName: site.brand };
export const viewport: Viewport = { themeColor: "#101010", colorScheme: "dark" };
export const revalidate = 300;
export const generateStaticParams = () => locales.map((locale) => ({ locale }));

export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const locale = await getLocale(params);
  const d = dict(locale), content = await getContent();
  return (
    <html lang={localeTags[locale]} className={`${cormorant.variable} ${manrope.variable}`}>
      <body>
        <div className="pointer-events-none fixed inset-0 -z-10"><DotField className="block" /></div>
        <a href="#main" className="fixed top-3 left-3 z-[100] -translate-y-24 bg-gold px-4 py-2 text-black focus:translate-y-0">{d.common.skip}</a>
        <TransitionProvider titles={{ masters: d.nav.masters, contacts: d.nav.contacts }}>
          <main id="main">{children}</main>
          <Footer locale={locale} d={d} hours={content.hours} />
        </TransitionProvider>
        <Header locale={locale} d={{ nav: d.nav, common: d.common }} />
        <Cursor />
        {process.env.NEXT_PUBLIC_DEMO === "1" && <DemoMark />}
        <JsonLd data={salonLd(locale, content)} />
      </body>
    </html>
  );
}
