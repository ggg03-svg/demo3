import { requireAdmin } from "@/server/auth";
import { loadContent, t, type Master, type PortfolioCategory, type Work } from "@/server/content";
import { ActionForm, Check, Field, ImageField, L10nField, RemoveButton, Select } from "@/components/admin/ui";
import { Panel, Row, Title } from "@/components/admin/blocks";
import { saveWork, saveWorkCategory } from "../../actions";

const WorkForm = ({ w, cats, masters }: { w?: Work; cats: PortfolioCategory[]; masters: Master[] }) => (
  <ActionForm action={saveWork} resetOnOk={!w} className="grid gap-4">
    <input type="hidden" name="id" value={w?.id ?? ""} />
    <ImageField value={w?.image} /><L10nField label="Название" name="title" value={w?.title} /><L10nField label="Описание" name="description" value={w?.description} long />
    <div className="grid gap-3 sm:grid-cols-3"><Select label="Категория" name="category_id" value={w?.category_id} options={cats.map((c) => [c.id, t(c.name, "ru")])} /><Select label="Мастер" name="master_id" value={w?.master_id ?? ""} options={[["", "Без мастера"], ...masters.map((m) => [m.id, t(m.name, "ru")] as [string, string])]} /><Field label="Порядок" name="sort" type="number" min={0} value={w?.sort ?? 0} /></div>
    <Check label="Показывать на главной" name="featured" on={w?.featured} />
  </ActionForm>
);
const CatForm = ({ c }: { c?: PortfolioCategory }) => (
  <ActionForm action={saveWorkCategory} resetOnOk={!c} className="grid gap-4"><input type="hidden" name="id" value={c?.id ?? ""} /><L10nField label="Название" name="name" value={c?.name} /><div className="w-28"><Field label="Порядок" name="sort" type="number" min={0} value={c?.sort ?? 100} /></div></ActionForm>
);

export default async function Portfolio() {
  await requireAdmin();
  const { works, portfolioCategories: cats, masters } = await loadContent();
  const cat = new Map(cats.map((c) => [c.id, t(c.name, "ru")])), who = new Map(masters.map((m) => [m.id, t(m.name, "ru")]));
  return (
    <>
      <Title>Портфолио</Title>
      <Panel>{cats.length ? <Row title="Загрузить работу"><WorkForm cats={cats} masters={masters} /></Row> : <p>Сначала создайте категорию.</p>}</Panel>
      <Panel title="Работы">{works.map((w) => <Row key={w.id} title={t(w.title, "ru")} image={w.image} note={[cat.get(w.category_id), who.get(w.master_id ?? ""), w.featured && "на главной"].filter(Boolean).join(", ")}><WorkForm w={w} cats={cats} masters={masters} /><RemoveButton table="portfolio" id={w.id} what={t(w.title, "ru")} /></Row>)}</Panel>
      <Panel title="Категории работ">{cats.map((c) => <Row key={c.id} title={t(c.name, "ru")} note={`Работ: ${works.filter((w) => w.category_id === c.id).length}`}><CatForm c={c} /><RemoveButton table="portfolio_categories" id={c.id} what={t(c.name, "ru")} /></Row>)}<Row title="Добавить категорию"><CatForm /></Row></Panel>
    </>
  );
}
