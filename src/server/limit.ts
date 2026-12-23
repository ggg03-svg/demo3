import "server-only";

const g = globalThis as unknown as { __lumeHits?: Map<string, number[]> };
const hits = (g.__lumeHits ??= new Map());

/** Sliding window per server instance. The database rules (duplicates, max active bookings) are the hard limit. */
export function allow(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t: number) => now - t < windowMs);
  if (list.length >= max) return false;
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (now - v[v.length - 1] > windowMs) hits.delete(k);
  return true;
}
export const clientIp = (h: Headers) => h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
