import type { Metadata } from "next";
import "@/styles/globals.css";
import { cormorant, manrope } from "@/app/fonts";
import { site } from "@/config/site";

export const metadata: Metadata = { title: `Админ-панель | ${site.brand}`, robots: { index: false, follow: false } };

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return <html lang="ru" className={`${cormorant.variable} ${manrope.variable}`}><body>{children}</body></html>;
}
