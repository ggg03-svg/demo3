import { requireAdmin } from "@/server/auth";
import { loadContent, t, type Category, type Master, type Service } from "@/server/content";
import { ActionForm, Check, Field, ImageField, L10nField, RemoveButton } from "@/components/admin/ui";
import { Panel, Row, Title } from "@/components/admin/blocks";
import { saveMaster } from "../../actions";

const Form = ({ m, services, categories }: { m?: Master; services: Service[]; categories: Category[] }) => (
  <ActionForm action={saveMaster} resetOnOk={!m} className="grid gap-4">
    <input type="hidden" name="id" value={m?.id ?? ""} />
    <L10nField label="Имя" name="name" value={m?.name} /><L10nField label="Специализация" name="role" value={m?.role} /><L10nField label="Биография" name="bio" value={m?.bio} long />
    <div className="flex flex-wrap items-end gap-6"><div className="w-28"><Field label="Опыт, лет" name="experience_years" type="number" min={0} max={70} value={m?.experience_years ?? 1} /></div><div className="w-28"><Field label="Порядок" name="sort" type="number" min={0} value={m?.sort ?? 100} /></div><Check label="Показывать на сайте" name="active" on={m?.active ?? true} /></div>
    <fieldset><legend className="mb-2 text-sm text-muted">Услуги мастера</legend>
      <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">{categories.map((c) => { const list = services.filter((s) => s.category_id === c.id); return list.length > 0 && <div key={c.id}><p className="text-sm text-gold">{t(c.name, "ru")}</p>{list.map((s) => <Check key={s.id} label={t(s.name, "ru")} name="links" value={s.id} on={m?.services.includes(s.id)} />)}</div>; })}</div>
    </fieldset>
    <ImageField value={m?.photo} label="Портрет" />
  </ActionForm>
);

export default async function Masters() {
  await requireAdmin();
  const { masters, services, categories } = await loadContent();
  return (
    <>
      <Title>Мастера</Title>
      <Panel><Row title="Добавить мастера"><Form services={services} categories={categories} /></Row></Panel>
      <Panel>{masters.map((m) => <Row key={m.id} title={t(m.name, "ru")} image={m.photo} off={!m.active} note={`${t(m.role, "ru")}, услуг: ${m.services.length}`}><Form m={m} services={services} categories={categories} /><RemoveButton table="masters" id={m.id} what={t(m.name, "ru")} /></Row>)}</Panel>
    </>
  );
}
