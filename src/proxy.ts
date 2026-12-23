import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { defaultLocale, isLocale, locales } from "@/config/site";

/** Sends locale-less addresses to the right language: /prices -> /ru/prices or /kk/prices. */
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  // the client demo has no admin panel at all, including its server actions
  if (pathname.startsWith("/admin")) return process.env.NEXT_PUBLIC_DEMO === "1" ? new NextResponse("Not found", { status: 404 }) : refreshSession(req);
  if (isLocale(pathname.split("/")[1])) return NextResponse.next();
  const preferred = req.headers.get("accept-language")?.split(",").map((l) => l.trim().slice(0, 2).toLowerCase()).find((l) => (locales as readonly string[]).includes(l));
  const url = req.nextUrl.clone();
  url.pathname = `/${preferred ?? defaultLocale}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url, 307);
}

/** Keeps the Supabase session alive; access itself is checked in every admin page and action. */
async function refreshSession(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) return res;
  const client = createServerClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  await client.auth.getUser();
  return res;
}

export const config = { matcher: ["/((?!api|_next|images|models|.*\\..*).*)"] };
