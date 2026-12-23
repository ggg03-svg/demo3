/** Client-safe: picks a language from a {ru, kk} value, falling back to Russian. */
export type L10n = { ru?: string; [locale: string]: string | undefined };
export const t = (v: L10n | null | undefined, locale: string) => v?.[locale] || v?.ru || "";
