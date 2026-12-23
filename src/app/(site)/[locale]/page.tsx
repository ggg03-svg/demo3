import { dict } from "@/i18n";
import { hoursText } from "@/lib/hours";
import { getLocale, pageMeta, type LocaleParams } from "@/lib/seo";
import { getContent, t } from "@/server/content";
import { instagramPosts } from "@/server/instagram";
import { Hero } from "@/components/home/Hero";
import { Atmosphere, CallToAction, InstagramStrip, Manifesto, MastersRow, Popular, Reviews, ServicesIndex, Why } from "@/components/home/sections";
import { MaskImage, Parallax, SplitLines } from "@/components/motion/effects";
import { TLink } from "@/components/motion/Transition";
import { ContactDetails, MapCard } from "@/components/site/ContactBlock";

export const generateMetadata = pageMeta("home", "");

export default async function Home({ params }: LocaleParams) {
  const locale = await getLocale(params);
  const d = dict(locale), c = await getContent();
  const featured = c.works.filter((w) => w.featured).slice(0, 5);
  const posts = await instagramPosts(c.works, locale);
  // an uneven magazine spread rather than a grid: each slot has its own size, offset and drift
  const slots = [
    "md:col-span-5 md:col-start-1", "md:col-span-4 md:col-start-8 md:mt-56", "md:col-span-3 md:col-start-3 md:-mt-24",
    "md:col-span-5 md:col-start-7 md:mt-16", "md:col-span-4 md:col-start-2 md:-mt-44",
  ];
  return (
    <>
      <Hero locale={locale} d={d.hero} />
      <Manifesto locale={locale} d={d} />
      <ServicesIndex locale={locale} d={d} categories={c.categories} />
      <Popular locale={locale} d={d} services={c.services.filter((s) => s.popular)} />
      <Why d={d} />

      <section className="bg-black py-24 md:py-40">
        <div className="gutter">
          <SplitLines className="display-lg mb-14 md:mb-24 md:text-center">{d.home.worksTitle}</SplitLines>
          <div className="grid gap-y-14 md:grid-cols-12 md:gap-x-6">
            {featured.map((w, i) => (
              <Parallax key={w.id} speed={[20, 90, 50, 110, 30][i]} className={`${slots[i]} ${i % 2 ? "max-md:ml-[22%]" : "max-md:mr-[14%]"}`}>
                <TLink href={`/${locale}/portfolio?work=${w.id}`} data-cursor={d.common.view} className="block">
                                      <MaskImage src={w.image} alt={t(w.title, locale)} sizes="(max-width: 768px) 80vw, 42vw" variant={(["arch", "side", "up", "up", "side"] as const)[i]} className={["aspect-[4/5]", "aspect-[3/4]", "aspect-square", "aspect-[5/6]", "aspect-[4/5]"][i]} />
                  <p className="mt-4 grid justify-items-center gap-1 text-center text-ivory/70"><span className="serif text-2xl text-ivory">{t(w.title, locale)}</span><span>{t(c.masters.find((m) => m.id === w.master_id)?.name, locale)}</span></p>
                </TLink>
              </Parallax>
            ))}
          </div>
          <p className="mt-20 text-center"><TLink href={`/${locale}/portfolio`} className="btn btn-line">{d.common.allWorks}</TLink></p>
        </div>
      </section>

      <MastersRow locale={locale} d={d} masters={c.masters} works={c.works} />
      <Atmosphere d={d} />
      <Reviews locale={locale} d={d} reviews={c.reviews} />
      <InstagramStrip d={d} posts={posts} />
      <CallToAction locale={locale} d={d} />

      <section className="bg-ivory py-24 text-black md:py-32">
        <div className="gutter grid gap-12 lg:grid-cols-2 lg:gap-20">
          <div>
            <SplitLines className="display-md mb-10">{d.home.contactsTitle}</SplitLines>
            <ContactDetails locale={locale} d={d} hours={hoursText(c.hours, locale, d)} />
          </div>
          <MapCard d={d} className="arch min-h-[26rem] lg:min-h-[38rem]" />
        </div>
      </section>
    </>
  );
}
