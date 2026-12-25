# Zhamilia Beauty Studio

Сайт премиального салона красоты в Алматы: 3D-сцены из Blender, онлайн-запись, админ-панель, русский и казахский языки.

## Запуск

```powershell
npm install
npm run dev
```

Сайт откроется на http://localhost:3000, панель на http://localhost:3000/admin (вход из `.env.local`: `ADMIN_EMAIL`, `ADMIN_PASSWORD`).

Аккаунты для этого не нужны. Без `DATABASE_URL` работает встроенный PostgreSQL (PGlite) с теми же таблицами и функциями; данные лежат в `.data/`. Удалите эту папку, чтобы вернуться к демо-данным.

| Команда | Что делает |
|---|---|
| `npm test` | Проверяет слоты, пересечения, повторы, телефоны, текст для WhatsApp |
| `npm run typecheck` | Проверяет типы |
| `npm run build`, затем `npm start` | Рабочая сборка |
| `node scripts/check-site.mjs` | Обходит запущенный сайт: ссылки, SEO, доступ, гонка за слот (создаёт одну запись) |

## Что где менять

- **Название, телефон, WhatsApp, Instagram, адрес, правила записи:** `src/config/site.ts`
- **Тексты страниц:** `src/i18n/ru.ts`, `src/i18n/kk.ts`
- **Услуги, цены, мастера, портфолио, отзывы, расписание:** `/admin`
- **Цвета и шрифты:** `src/styles/globals.css`, `src/app/fonts.ts`

Английский: добавьте `"en"` в `locales` в `src/config/site.ts` и создайте `src/i18n/en.ts`. TypeScript покажет каждую строку, которую осталось перевести.

## Выход в интернет

1. **Supabase.** Создайте проект. В SQL Editor выполните `supabase/migrations/0001_init.sql`, затем `supabase/seed.sql` (демо-каталог, по желанию).
2. **Администратор.** Authentication → Users → Add user. Отключите свободную регистрацию. Почту впишите в `ADMIN_EMAILS`.
3. **Google Sheets.** Инструкция в начале файла `integrations/google-apps-script/Code.gs`.
4. **Хостинг.** Загрузите проект на Vercel или другой хостинг с Node.js 22+ и задайте переменные из `.env.example`.
5. Откройте `/admin/launch`: там видно, что ещё не настроено.

## Как устроена запись

Свободное время и создание записи считает одна функция PostgreSQL, `create_booking`, внутри одной транзакции. Поверх неё стоит ограничение `bookings_no_overlap`: база физически не примет две пересекающиеся записи к одному мастеру, даже если запросы пришли одновременно. Повторная отправка той же формы возвращает уже созданную запись. С одного номера нельзя записаться дважды на одно время или держать больше пяти активных записей.

Google Sheets получает копию. Если Google недоступен, запись сохраняется, а отправка повторяется при следующей записи или по кнопке в панели.

## 3D и изображения

Все модели и кадры сделаны в Blender скриптами из `blender/`; стоков и чужих фотографий нет.

```powershell
$b = "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"
& $b -b --factory-startup -P blender/envmap.py                  # студийный свет, HDRI
& $b -b --factory-startup -P blender/models.py -- sculpture     # также flower, cosmetics; --lite для телефонов
& $b -b --factory-startup -P blender/stills.py -- braid         # кадр из списка SHOTS
& $b -b --factory-startup -P blender/interior.py -- wide        # интерьер
```

После экспорта моделей увеличьте `VERSION` в `src/components/three/scenes.tsx`. Редактируемые сцены лежат в `blender/sources/`.
