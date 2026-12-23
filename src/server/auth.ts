import "server-only";
import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createServerClient } from "@supabase/ssr";

const COOKIE = "lume_admin", HOURS = 12;
export const authMode = (): "supabase" | "local" | "none" =>
  process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY ? "supabase"
  : process.env.ADMIN_EMAIL && (process.env.ADMIN_PASSWORD?.length ?? 0) >= 12 && (process.env.SESSION_SECRET?.length ?? 0) >= 32 ? "local" : "none";

const sign = (v: string) => createHmac("sha256", process.env.SESSION_SECRET!).update(v).digest("base64url");
const same = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

async function supabase() {
  const jar = await cookies();
  return createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => jar.getAll(),
      // Server Components cannot write cookies; proxy.ts refreshes the session there
      setAll: (list) => { try { list.forEach(({ name, value, options }) => jar.set(name, value, options)); } catch {} },
    },
  });
}

/** Signing in is not enough: the account must be listed in ADMIN_EMAILS or carry app_metadata.role = "admin". */
const isAdmin = (u: { email?: string; app_metadata?: Record<string, unknown> }) =>
  u.app_metadata?.role === "admin" ||
  (!!u.email && (process.env.ADMIN_EMAILS ?? "").toLowerCase().split(",").map((s) => s.trim()).includes(u.email.toLowerCase()));

export const getAdmin = cache(async (): Promise<{ email: string } | null> => {
  const mode = authMode();
  if (mode === "supabase") {
    const { data } = await (await supabase()).auth.getUser();
    return data.user && isAdmin(data.user) ? { email: data.user.email ?? "" } : null;
  }
  if (mode === "local") {
    const [exp, sig] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
    // binding the signature to the password logs every session out when it changes
    if (exp && sig && +exp > Date.now() && same(sig, sign(`${exp}|${process.env.ADMIN_EMAIL}|${process.env.ADMIN_PASSWORD}`))) return { email: process.env.ADMIN_EMAIL! };
  }
  return null;
});

/** Called by every admin page and every admin action. */
export async function requireAdmin() {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

export async function signIn(email: string, password: string): Promise<boolean> {
  const mode = authMode();
  if (mode === "supabase") {
    const client = await supabase();
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error || !data.user) return false;
    if (isAdmin(data.user)) return true;
    await client.auth.signOut();
    return false;
  }
  if (mode === "local") {
    const ok = [same(email.trim().toLowerCase(), process.env.ADMIN_EMAIL!.toLowerCase()), same(password, process.env.ADMIN_PASSWORD!)].every(Boolean);
    if (!ok) return false;
    const exp = String(Date.now() + HOURS * 36e5);
    (await cookies()).set(COOKIE, `${exp}.${sign(`${exp}|${process.env.ADMIN_EMAIL}|${process.env.ADMIN_PASSWORD}`)}`, {
      httpOnly: true, sameSite: "lax", secure: (process.env.NEXT_PUBLIC_SITE_URL ?? "").startsWith("https"), path: "/", maxAge: HOURS * 3600,
    });
    return true;
  }
  return false;
}

export async function signOut() {
  if (authMode() === "supabase") await (await supabase()).auth.signOut();
  (await cookies()).delete(COOKIE);
}
