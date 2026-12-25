import "server-only";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

export type Row = Record<string, unknown>;
type Param = string | number | boolean | null | string[];
export type Db = { query: <T = Row>(text: string, params?: Param[]) => Promise<T[]>; kind: "postgres" | "local" };

const g = globalThis as unknown as { __lumeDb?: Promise<Db> };

/**
 * DATABASE_URL set  -> Supabase / any PostgreSQL.
 * Otherwise         -> embedded PostgreSQL (PGlite) in .data/, same schema and functions,
 *                      so the whole project runs locally without any account.
 */
export function db(): Promise<Db> {
  g.__lumeDb ??= connect().catch((e) => {
    g.__lumeDb = undefined;
    throw e;
  });
  return g.__lumeDb;
}

async function connect(): Promise<Db> {
  if (process.env.DATABASE_URL) {
    const { default: postgres } = await import("postgres");
    // prepare: false keeps it compatible with Supabase's transaction pooler
    const sql = postgres(process.env.DATABASE_URL, { prepare: false, max: 5, idle_timeout: 20 });
    return { kind: "postgres", query: async (text, params = []) => (await sql.unsafe(text, params as never[])) as never };
  }
  const building = process.env.NEXT_PHASE === "phase-production-build";
  // a hosted demo has no admin and saves nothing, so a throwaway in-memory catalogue is enough
  const hostedDemo = Boolean(process.env.VERCEL) && process.env.NEXT_PUBLIC_DEMO === "1";
  if (process.env.VERCEL && !building && !hostedDemo) throw new Error("DATABASE_URL is required in production");
  return openLocal(building || hostedDemo ? undefined : path.join(dataDir, "pg"));
}

/** Local database and uploads. DATA_DIR lets a second copy of the site run without touching this one: PGlite allows one process per folder. */
export const dataDir = process.env.DATA_DIR || path.join(process.cwd(), ".data");

/** dir undefined = in-memory (used while building, when several workers run at once, and in tests) */
export async function openLocal(dir?: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { btree_gist } = await import("@electric-sql/pglite/contrib/btree_gist");
  if (dir && !existsSync(path.dirname(dir))) mkdirSync(path.dirname(dir), { recursive: true });
  const pg = await PGlite.create({ dataDir: dir, extensions: { btree_gist } });
  const { rows } = await pg.query<{ ok: boolean }>("select to_regclass('public.bookings') is not null as ok");
  if (!rows[0].ok) {
    const read = (f: string) => readFileSync(path.join(process.cwd(), "supabase", f), "utf8");
    await pg.transaction(async (tx) => {
      await tx.exec(read("migrations/0001_init.sql"));
      await tx.exec(read("seed.sql"));
    });
  }
  return { kind: "local", query: async (text, params = []) => (await pg.query(text, params)).rows as never };
}

/** Business errors raised by SQL functions arrive as the exception message. */
export const errorCode = (e: unknown) => (e instanceof Error ? e.message : String(e));
