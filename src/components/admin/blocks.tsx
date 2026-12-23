import Image from "next/image";
import type { ReactNode } from "react";

export const Title = ({ children, aside }: { children: ReactNode; aside?: ReactNode }) => (
  <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><h1 className="text-4xl">{children}</h1>{aside}</div>
);
export const Panel = ({ title, children }: { title?: string; children: ReactNode }) => (
  <section className="mb-8 rounded-lg bg-charcoal p-5 sm:p-6">{title && <h2 className="mb-5 text-2xl">{title}</h2>}{children}</section>
);
/** Collapsed editor row; native <details>, so it works before scripts load. */
export const Row = ({ title, note, image, off, children }: { title: string; note?: ReactNode; image?: string; off?: boolean; children: ReactNode }) => (
  <details className="group border-t border-ivory/12 last:border-b">
    <summary className="flex list-none items-center gap-4 py-3 hover:text-gold [&::-webkit-details-marker]:hidden">
      {image !== undefined && <span className="relative h-13 w-11 shrink-0 overflow-hidden rounded bg-graphite">{image && <Image src={image} alt="" fill sizes="44px" className="object-cover" />}</span>}
      <span className={`min-w-0 flex-1 ${off ? "opacity-50" : ""}`}><span className="block font-medium">{title}{off && " (скрыто)"}</span>{note && <span className="block text-sm text-muted">{note}</span>}</span>
      <span aria-hidden className="text-xl text-gold transition-transform group-open:rotate-45">+</span>
    </summary>
    <div className="pt-2 pb-7">{children}</div>
  </details>
);
