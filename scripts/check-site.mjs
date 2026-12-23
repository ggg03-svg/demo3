// Crawls the running site:  node scripts/check-site.mjs [http://localhost:3000]
// Checks every internal link, asset and #anchor, SEO tags, both languages, access control and the booking API.
// The booking part creates one real booking, so run it against a local or staging copy.
const base = process.argv[2] ?? "http://localhost:3000";
const problems = [], seen = new Map(), queue = ["/ru", "/kk"], assets = new Set(), anchors = [];
const bad = (m) => problems.push(m);
const get = (p, o) => fetch(base + p, { redirect: "manual", ...o });
const decode = (s) => s.replaceAll("&amp;", "&").replaceAll("&quot;", '"');

async function visit(path) {
  const res = await get(path), html = await res.text();
  seen.set(path, html);
  if (res.status !== 200) return bad(`${res.status} ${path}`);
  const one = (re, what) => { const n = [...html.matchAll(re)].length; if (n !== 1) bad(`${path}: ${what} x${n}`); };
  one(/<h1[\s>]/g, "h1"); one(/<title>/g, "title"); one(/rel="canonical"/g, "canonical"); one(/name="description"/g, "description");
  one(/property="og:image"/g, "og:image");
  if (!/hrefLang="kk-KZ"/i.test(html)) bad(`${path}: hreflang`);
  for (const m of html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)) try { JSON.parse(m[1]); } catch { bad(`${path}: broken JSON-LD`); }
  if (!html.includes('"BeautySalon"')) bad(`${path}: BeautySalon`);
  for (const m of html.matchAll(/<img(?![^>]*\salt=)[^>]*>/g)) bad(`${path}: img without alt ${m[0].slice(0, 80)}`);
  for (const m of html.matchAll(/\shref="(\/[^"]*)"/g)) {
    const u = new URL(decode(m[1]), base);
    if (/\.\w+$/.test(u.pathname)) { assets.add(u.pathname + u.search); continue; }
    if (u.hash) anchors.push([path, u.pathname, u.hash.slice(1)]);
    if (!seen.has(u.pathname) && !queue.includes(u.pathname)) queue.push(u.pathname);
  }
  for (const m of html.matchAll(/\ssrc="(\/[^"]+)"/g)) assets.add(decode(m[1]));
}
while (queue.length) await Promise.all(queue.splice(0, 6).map(visit));
for (const [from, p, id] of anchors) if (!seen.get(p)?.includes(`id="${id}"`)) bad(`${from}: missing anchor ${p}#${id}`);
for (const f of ["studio.hdr", ...["sculpture", "flower", "cosmetics"].flatMap((n) => [`${n}.glb`, `${n}-lite.glb`])]) assets.add(`/models/${f}`);
const list = [...assets];
while (list.length) await Promise.all(list.splice(0, 8).map(async (a) => { const r = await get(a); await r.arrayBuffer(); if (r.status !== 200) bad(`${r.status} ${a}`); }));

const expect = async (what, p, status, o) => { const r = await get(p, o); if (r.status !== status) bad(`${what}: expected ${status}, got ${r.status}`); return r; };
await expect("unknown page", "/ru/nope", 404); await expect("unknown master", "/ru/masters/nope", 404);
await expect("robots", "/robots.txt", 200); await expect("sitemap", "/sitemap.xml", 200);
const root = await expect("root redirect", "/prices", 307, { headers: { "accept-language": "kk-KZ,kk;q=0.9" } });
if (!root.headers.get("location")?.endsWith("/kk/prices")) bad("language redirect");
for (const p of ["", "/calendar", "/services", "/masters", "/portfolio", "/schedule", "/reviews", "/launch"]) {
  const r = await get("/admin" + p), body = await r.text();
  if (r.status === 200 && !body.includes("/admin/login")) bad(`/admin${p} is open without sign-in`);
}
await expect("export needs sign-in", "/admin/export", 403);

// booking: many clients race for one slot, exactly one may win
const days = (await (await get("/api/availability?service=massage-relax&master=timur")).json()).days, date = days.at(-2);
const { slots } = await (await get(`/api/availability?service=massage-relax&master=timur&date=${date}`)).json();
const post = (b) => get("/api/bookings", { method: "POST", headers: { "content-type": "application/json", "x-real-ip": Math.random().toString() }, body: JSON.stringify(b) });
const seed = String(Date.now()).slice(-6);
const race = await Promise.all(Array.from({ length: 7 }, (_, i) => post({ key: crypto.randomUUID(), service: "massage-relax", master: "timur", date, start: slots[0], name: "Проверка сайта", phone: `+7702${seed}${i}`, locale: "ru" })));
const codes = race.map((r) => r.status).sort().join();
if (codes !== "201,409,409,409,409,409,409") bad(`booking race: ${codes}`);
const after = await (await get(`/api/availability?service=massage-relax&master=timur&date=${date}`)).json();
if (after.slots.includes(slots[0])) bad("booked slot is still offered");
if ((await post({ service: "x" })).status !== 400) bad("invalid booking accepted");

console.log(`pages: ${seen.size}, assets: ${assets.size}, anchors: ${anchors.length}, race: ${codes}`);
console.log(problems.length ? "PROBLEMS\n" + [...new Set(problems)].join("\n") : "OK");
process.exit(problems.length ? 1 : 0);
