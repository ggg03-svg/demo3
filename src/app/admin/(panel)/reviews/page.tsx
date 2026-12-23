import { requireAdmin } from "@/server/auth";
import { loadContent, t, type Review } from "@/server/content";
import { ActionForm, Check, Field, L10nField, RemoveButton } from "@/components/admin/ui";
import { Panel, Row, Title } from "@/components/admin/blocks";
import { saveReview } from "../../actions";

const Form = ({ r }: { r?: Review }) => (
  <ActionForm action={saveReview} resetOnOk={!r} className="grid gap-4">
    <input type="hidden" name="id" value={r?.id ?? ""} />
    <Field label="Автор" name="author" value={r?.author} maxLength={80} required /><L10nField label="Текст" name="body" value={r?.body} long /><L10nField label="Услуга" name="service" value={r?.service} />
    <div className="flex flex-wrap items-end gap-6"><div className="w-28"><Field label="Порядок" name="sort" type="number" min={0} value={r?.sort ?? 0} /></div><Check label="Показывать на сайте" name="active" on={r?.active ?? true} /><Check label="Это образец" name="is_demo" on={r?.is_demo} /></div>
  </ActionForm>
);
export default async function Reviews() {
  await requireAdmin();
  const { reviews } = await loadContent();
  return (
    <>
      <Title>Отзывы</Title>
      <Panel><Row title="Добавить отзыв"><Form /></Row></Panel>
      <Panel>{reviews.map((r) => <Row key={r.id} title={r.author} off={!r.active} note={r.is_demo ? "Образец, замените реальным отзывом" : t(r.service, "ru")}><Form r={r} /><RemoveButton table="reviews" id={r.id} what={r.author} /></Row>)}</Panel>
    </>
  );
}
