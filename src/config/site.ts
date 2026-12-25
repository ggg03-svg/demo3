/**
 * Единственный файл с названием, контактами и настройками салона.
 * Поменяйте значения здесь, и они обновятся на сайте, в SEO, WhatsApp и админ-панели.
 */
export const site = {
  brand: "Zhamilia Beauty Studio",
  /** Короткое имя для крупного логотипа в подвале */
  brandShort: "Zhamilia",
  /** Адрес сайта без слеша на конце; в продакшене задаётся через NEXT_PUBLIC_SITE_URL */
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),

  hero: { title: ["Beauty is", "an art."], bookCta: { ru: 'Записаться', kk: 'Жазылу' }, servicesCta: { ru: 'Наши услуги', kk: 'Қызметтер' } },

  contacts: {
    /** true, пока ниже заглушки: админ-панель напомнит их заменить */
    placeholder: true,
    phone: "+7 (708) 613-38-90",
    /** Только цифры, в международном формате */
    whatsapp: "77086133890",
    /** Без @; пока пусто, ссылки на Instagram скрыты */
    instagram: "" as string,
    email: "",
    address: { ru: "Улица и дом появятся здесь", kk: "Көше мен үй осында көрсетіледі" },
    city: { ru: "Алматы, Казахстан", kk: "Алматы, Қазақстан" },
    /** Запрос или координаты для карты Google */
    mapQuery: "Алматы, Казахстан",
    geo: { lat: 43.238949, lng: 76.889709 },
  },

  /** Способы оплаты и удобства, показаны в контактах */
  payment: { ru: ["Наличный расчёт", "Перевод с карты", "Оплата по QR-коду"], kk: ["Қолма-қол ақша", "Картадан аударым", "QR-код арқылы төлем"] },
  amenities: { ru: ["Wi-Fi для клиентов"], kk: ["Клиенттерге Wi-Fi"] },

  booking: {
    /** Шаг сетки слотов, минут */
    slotStep: 30,
    /** За сколько минут до визита закрывается запись */
    leadMinutes: 120,
    /** На сколько дней вперёд открыта запись */
    horizonDays: 60,
  },
} as const;

/** Чтобы добавить английский: допишите "en" сюда и создайте src/i18n/en.ts по образцу ru.ts */
export const locales = ["ru", "kk"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ru";
export const localeLabels: Record<Locale, string> = { ru: "Рус", kk: "Қаз" };
export const localeTags: Record<Locale, string> = { ru: "ru-KZ", kk: "kk-KZ" };
export const isLocale = (v: string): v is Locale => (locales as readonly string[]).includes(v);
