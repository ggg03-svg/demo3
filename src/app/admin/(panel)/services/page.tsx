import { requireAdmin } from "@/server/auth";
import { loadContent, t, type Category, type Master, type Service } from "@/server/content";
import { duration, priceLabel } from "@/lib/format";
import { ActionForm, Check, Field, ImageField, L10nField, RemoveButton, Select } from "@/components/admin/ui";
import { Panel, Row, Title } from "@/components/admin/blocks";
import { saveCategory, saveService } from "../../actions";

function ServiceForm({ s, cats, masters, cat }: { s?: Service; cats: Category[]; masters: Master[]; cat?: string }) {
  return (
    <ActionForm action={saveService} resetOnOk={!s} className="grid gap-4">
      <input type="hidden" name="id" value={s?.id ?? ""} />
      <L10nField label="Название" name="name" value={s?.name} /><L10nField label="Описание" name="description" value={s?.description} long />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Select label="Категория" name="category_id" value={s?.category_id ?? cat} options={cats.map((c) => [c.id, t(c.name, "ru")])} />
        <Field label="Цена, ₸ (0 = по запросу)" name="price" type="number" min={0} step={1} value={s?.price} required /><Field label="Длительность, мин" name="duration_min" type="number" min={5} max={720} value={s?.duration_min ?? 60} required /><Field label="Порядок" name="sort" type="number" min={0} value={s?.sort ?? 100} />
      </div>
      <div className="flex flex-wrap gap-x-6"><Check label="Цена «от»" name="price_from" on={s?.price_from} /><Check label="Популярная" name="popular" on={s?.popular} /><Check label="Показывать на сайте" name="active" on={s?.active ?? true} /></div>
      <fieldset><legend className="mb-1 text-sm text-muted">Кто выполняет</legend><div className="flex flex-wrap gap-x-6">{masters.map((m) => <Check key={m.id} label={t(m.name, "ru")} name="links" value={m.id} on={m.services.includes(s?.id ?? "")} />)}</div></fieldset>
      <ImageField value={s?.image} />
    </ActionForm>
  );
}
const CategoryForm = ({ c }: { c?: Category }) => (
  <ActionForm action={saveCategory} resetOnOk={!c} className="grid gap-4">
    <input type="hidden" name="id" value={c?.id ?? ""} />
    <L10nField label="Название" name="name" value={c?.name} /><L10nField label="Описание" name="description" value={c?.description} long />
    <div className="flex flex-wrap items-end gap-6"><div className="w-28"><Field label="Порядок" name="sort" type="number" min={0} value={c?.sort ?? 100} /></div><Check label="Показывать на сайте" name="active" on={c?.active ?? true} /></div>
    <ImageField value={c?.image} />
  </ActionForm>
);

export default async function Services() {
  await requireAdmin();
  const { categories, services, masters } = await loadContent();
  return (
    <>
      <Title>Услуги и цены</Title>
      <Panel>{categories.length ? <Row title="Добавить услугу"><ServiceForm cats={categories} masters={masters} /></Row> : <p>Сначала создайте категорию.</p>}<Row title="Добавить категорию"><CategoryForm /></Row></Panel>
      {categories.map((c) => {
        const rows = services.filter((s) => s.category_id === c.id);
        return (
          <Panel key={c.id} title={t(c.name, "ru")}>
            <Row title="Настройки категории" image={c.image} off={!c.active}><CategoryForm c={c} />{rows.length ? <p className="mt-3 text-sm text-muted">Удалить можно только пустую категорию.</p> : <RemoveButton table="categories" id={c.id} what={t(c.name, "ru")} />}</Row>
            {rows.map((s) => <Row key={s.id} title={t(s.name, "ru")} image={s.image} off={!s.active} note={`${priceLabel(s, "ru")}, ${duration(s.duration_min, "ru")}${s.masters.length ? "" : ". Нет мастера: записаться нельзя"}`}><ServiceForm s={s} cats={categories} masters={masters} /><RemoveButton table="services" id={s.id} what={t(s.name, "ru")} /></Row>)}
          </Panel>);
      })}
    </>
  );
}
