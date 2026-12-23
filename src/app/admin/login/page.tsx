import { redirect } from "next/navigation";
import { site } from "@/config/site";
import { authMode, getAdmin } from "@/server/auth";
import { ActionForm, Field } from "@/components/admin/ui";
import { login } from "../actions";

export const dynamic = "force-dynamic";

export default async function Login() {
  if (await getAdmin()) redirect("/admin");
  return (
    <main className="grid min-h-dvh place-items-center bg-[radial-gradient(60%_60%_at_50%_30%,#292522,#101010)] p-5">
      <div className="w-full max-w-sm">
        <p className="serif mb-2 text-xl text-gold">{site.brand}</p>
        <h1 className="mb-8 text-4xl">Вход в панель</h1>
        {authMode() === "none"
          ? <p className="text-ivory/80">Вход ещё не настроен. Заполните в .env.local параметры Supabase или ADMIN_EMAIL, ADMIN_PASSWORD (от 12 символов) и SESSION_SECRET (от 32 символов).</p>
          : <ActionForm action={login} submit="Войти" className="grid gap-4"><Field label="Почта" name="email" type="email" autoComplete="username" required /><Field label="Пароль" name="password" type="password" autoComplete="current-password" required /></ActionForm>}
      </div>
    </main>
  );
}
