import { site, type Locale } from "@/config/site";

const nbsp = "\u00a0";

/** Same digits on server and browser: Intl data for kk differs between ICU builds, so group by hand. */
export const price = (v: number) => `${String(v).replace(/\B(?=(\d{3})+(?!\d))/g, nbsp)}${nbsp}₸`;

/** 0 means the salon has not published a price */
export const priceLabel = (s: { price: number; price_from?: boolean }, locale: Locale) => {
  if (!s.price) return locale === "kk" ? "Бағасы сұраныс бойынша" : "Цена по запросу";
  if (!s.price_from) return price(s.price);
  return locale === "kk" ? `${price(s.price)}-ден бастап` : `от${nbsp}${price(s.price)}`;
};

export const duration = (min: number, locale: Locale) => {
  const u = locale === "kk" ? { h: "сағ", m: "мин" } : { h: "ч", m: "мин" };
  const h = Math.floor(min / 60), m = min % 60;
  return [h && `${h}${nbsp}${u.h}`, m && `${m}${nbsp}${u.m}`].filter(Boolean).join(" ");
};

export const clock = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
export const parseClock = (s: string) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s);
  return m ? +m[1] * 60 + +m[2] : null;
};

const months: Record<Locale, string[]> = {
  ru: ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"],
  kk: ["қаңтар", "ақпан", "наурыз", "сәуір", "мамыр", "маусым", "шілде", "тамыз", "қыркүйек", "қазан", "қараша", "желтоқсан"],
};
export const monthNames: Record<Locale, string[]> = {
  ru: ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"],
  kk: ["Қаңтар", "Ақпан", "Наурыз", "Сәуір", "Мамыр", "Маусым", "Шілде", "Тамыз", "Қыркүйек", "Қазан", "Қараша", "Желтоқсан"],
};
export const weekdaysShort: Record<Locale, string[]> = {
  ru: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"],
  kk: ["Дс", "Сс", "Ср", "Бс", "Жм", "Сн", "Жк"],
};

/** iso = YYYY-MM-DD, always treated as a plain calendar date */
export const longDate = (iso: string, locale: Locale) => {
  const [y, m, d] = iso.split("-").map(Number);
  return locale === "kk" ? `${y} ж. ${d} ${months.kk[m - 1]}` : `${d} ${months.ru[m - 1]} ${y}`;
};
export const addDays = (iso: string, n: number) => new Date(Date.parse(iso + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const isoWeekday = (iso: string) => ((new Date(iso + "T00:00:00Z").getUTCDay() + 6) % 7) + 1;
/** Today in Almaty (UTC+5 all year) */
export const today = () => new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10);

export const years = (n: number, locale: Locale) => {
  if (locale === "kk") return `${n} жыл`;
  const a = n % 10, b = n % 100;
  return `${n} ${a === 1 && b !== 11 ? "год" : a >= 2 && a <= 4 && (b < 12 || b > 14) ? "года" : "лет"}`;
};

/** +7XXXXXXXXXX for Kazakhstan, E.164 for others; null if it cannot be a phone. */
export const normalizePhone = (raw: string) => {
  let d = raw.replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("8")) d = "7" + d.slice(1);
  if (d.length === 10 && !raw.trim().startsWith("+")) d = "7" + d;
  return d.length >= 11 && d.length <= 15 ? "+" + d : null;
};

export type WhatsAppBooking = { name: string; service: string; master: string; date: string; time: string; phone?: string; comment?: string };
export const whatsappUrl = (b?: WhatsAppBooking) => {
  const lines = ["Здравствуйте! Хочу записаться в ваш салон."];
  if (b) lines.push(`Имя: ${b.name}`, `Услуга: ${b.service}`, `Мастер: ${b.master}`, `Дата: ${b.date}`, `Время: ${b.time}`);
  if (b?.phone) lines.push(`Телефон: ${b.phone}`);
  if (b?.comment) lines.push(`Комментарий: ${b.comment}`);
  return `https://wa.me/${site.contacts.whatsapp}?text=${encodeURIComponent(lines.join("\n"))}`;
};
