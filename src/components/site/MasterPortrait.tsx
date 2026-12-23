import Image from "next/image";
import type { Master, Work } from "@/server/content";
import { t } from "@/server/l10n";

/** The master's photo, or their craft with an initial until a photo is uploaded in the admin panel. */
export function MasterPortrait({ master, works, locale, sizes, priority, big }: { master: Master; works: Work[]; locale: string; sizes: string; priority?: boolean; big?: boolean }) {
  const name = t(master.name, locale);
  if (master.photo) return <Image src={master.photo} alt={name} fill sizes={sizes} priority={priority} className="object-cover" />;
  const craft = works.find((w) => w.master_id === master.id)?.image ?? "/images/silk.webp";
  return (
    <>
      <Image src={craft} alt="" fill sizes={sizes} priority={priority} className="object-cover brightness-[.62] saturate-75" />
      <span aria-hidden className={`serif absolute inset-0 grid place-items-center text-ivory ${big ? "text-[clamp(9rem,26vw,24rem)]" : "text-[clamp(5rem,11vw,10rem)]"}`}>{name[0]}</span>
    </>
  );
}
