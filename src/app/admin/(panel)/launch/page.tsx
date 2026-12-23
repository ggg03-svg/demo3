import { site } from "@/config/site";
import { authMode, requireAdmin } from "@/server/auth";
import { loadContent } from "@/server/content";
import { db } from "@/server/db";
import { Panel, Title } from "@/components/admin/blocks";

/** What still separates the demo from a live salon site. */
export default async function Launch() {
  await requireAdmin();
  const c = await loadContent(), { kind } = await db(), env = process.env;
  const items: [boolean, string, string][] = [
    [!site.contacts.placeholder, "Контакты", "Замените телефон, WhatsApp, адрес и Instagram в src/config/site.ts и поставьте placeholder: false"],
    [site.url.startsWith("https"), "Домен", "Задайте NEXT_PUBLIC_SITE_URL: от него зависят canonical, sitemap и разметка для Google"],
    [kind === "postgres", "База данных", "Сейчас данные лежат в локальной папке .data. Подключите Supabase через DATABASE_URL"],
    [authMode() === "supabase", "Вход администраторов", "Включите Supabase Auth: SUPABASE_URL, SUPABASE_ANON_KEY и ADMIN_EMAILS"],
    [!!(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY), "Хранилище фотографий", "Добавьте SUPABASE_SERVICE_ROLE_KEY, чтобы фото хранились в Supabase Storage"],
    [!!(env.GOOGLE_SHEETS_WEBHOOK_URL && env.GOOGLE_SHEETS_SECRET), "Google Sheets", "Разверните integrations/google-apps-script/Code.gs и укажите адрес и секрет"],
    [!!env.INSTAGRAM_ACCESS_TOKEN, "Лента Instagram", "Без INSTAGRAM_ACCESS_TOKEN в ленте показываются работы из портфолио"],
    [c.masters.filter((m) => m.active).every((m) => m.photo), "Портреты мастеров", "Загрузите фотографии в разделе «Мастера»"],
    [!c.reviews.some((r) => r.active && r.is_demo), "Отзывы", "Замените образцы реальными отзывами"],
  ];
  return (
    <>
      <Title>Готовность к запуску</Title>
      <Panel><p className="mb-5 text-lg">Готово {items.filter((i) => i[0]).length} из {items.length}. Цены, мастера и тексты в каталоге тоже демонстрационные: проверьте их вручную.</p>
        <ul>{items.map(([ok, name, how]) => <li key={name} className="grid gap-x-6 gap-y-1 border-t border-ivory/12 py-4 sm:grid-cols-[14rem_1fr]"><span className={ok ? "text-ivory" : "text-gold"}>{ok ? "✓" : "○"} {name}</span><span className="text-ivory/75">{ok ? "Настроено" : how}</span></li>)}</ul>
      </Panel>
    </>
  );
}
