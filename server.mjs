// HGPA Classes — website + analytics server.
//   node server.mjs            → http://localhost:4173  (site)  and  /admin/  (dashboard)
// Needs Node.js 22.13 or newer (uses the built-in node:sqlite, no npm packages).
// Settings (environment variables):
//   PORT            default 4173
//   ADMIN_PASSWORD  admin dashboard password. If not set, one is generated on first run
//                   and saved in data/admin-password.txt
//   DATA_DIR        where the database and uploads live (default ./data)
import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes, randomUUID, createHash, timingSafeEqual } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

const ROOT = fileURLToPath(new URL(".", import.meta.url));
const PUBLIC = join(ROOT, "public");
const ADMIN = join(ROOT, "admin");
const DATA = process.env.DATA_DIR || join(ROOT, "data");
const UPLOADS = join(DATA, "uploads");
const PORT = Number(process.env.PORT || 4173);
mkdirSync(UPLOADS, { recursive: true });

/* ---------------- admin password ---------------- */
let ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const pwFile = join(DATA, "admin-password.txt");
if (!ADMIN_PASSWORD) {
  if (!existsSync(pwFile)) writeFileSync(pwFile, randomBytes(9).toString("base64url") + "\n");
  ADMIN_PASSWORD = readFileSync(pwFile, "utf8").trim();
  console.log(`Admin password: see ${pwFile} (or set ADMIN_PASSWORD)`);
}
const SALT = randomBytes(16).toString("hex"); // per-process salt for hashing IPs
const hash = (s) => createHash("sha256").update(SALT + s).digest("hex").slice(0, 16);

/* ---------------- database ---------------- */
const db = new DatabaseSync(join(DATA, "hgpa.db"));
db.exec(`
PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS visitors(
  id TEXT PRIMARY KEY, first_seen INTEGER, last_seen INTEGER, device TEXT, browser TEXT, os TEXT,
  first_source TEXT, landing TEXT, utm_campaign TEXT, name TEXT, email TEXT, phone TEXT, course TEXT, is_demo INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions(
  id TEXT PRIMARY KEY, visitor_id TEXT, started INTEGER, last_active INTEGER, source TEXT, referrer TEXT,
  landing TEXT, device TEXT, utm_source TEXT, utm_medium TEXT, utm_campaign TEXT, is_demo INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS events(
  id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, visitor_id TEXT, session_id TEXT, type TEXT, path TEXT,
  target TEXT, active_ms INTEGER DEFAULT 0, value INTEGER, product_id TEXT, is_demo INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS ev_ts ON events(ts);
CREATE INDEX IF NOT EXISTS ev_vis ON events(visitor_id, ts);
CREATE TABLE IF NOT EXISTS leads(
  id TEXT PRIMARY KEY, ts INTEGER, visitor_id TEXT, form TEXT, name TEXT, phone TEXT, email TEXT, course TEXT,
  branch TEXT, message TEXT, page TEXT, status TEXT DEFAULT 'new', notes TEXT DEFAULT '', is_demo INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS products(
  id TEXT PRIMARY KEY, title TEXT, type TEXT, course TEXT, price INTEGER, mrp INTEGER, description TEXT,
  image TEXT, format TEXT, active INTEGER DEFAULT 1, created INTEGER, sort INTEGER DEFAULT 0, is_demo INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS orders(
  id TEXT PRIMARY KEY, ts INTEGER, visitor_id TEXT, product_id TEXT, product_title TEXT, qty INTEGER, amount INTEGER,
  name TEXT, phone TEXT, email TEXT, address TEXT, city TEXT, pin TEXT, status TEXT DEFAULT 'new', notes TEXT DEFAULT '', is_demo INTEGER DEFAULT 0);
`);
for (const col of ["screen TEXT", "model TEXT", "lang TEXT"]) { try { db.exec("ALTER TABLE visitors ADD COLUMN " + col); } catch {} }
const q = (sql) => db.prepare(sql);

/* ---------------- helpers ---------------- */
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".json": "application/json", ".xml": "application/xml", ".txt": "text/plain; charset=utf-8", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".ico": "image/x-icon" };
const COURSE_PAGES = { "/ca/": "CA", "/cs/": "CS", "/cma/": "CMA", "/12th/": "11th & 12th" };
// course of a page: /ca/ and the live site's /ca-inter/, /cma-final/, /cs-executive/ … (faculty pages excluded)
const courseOf = (p) => (/^\/12th\//.test(p) ? "11th & 12th" : /^\/(ca|cs|cma)(\/|-(inter|foundation|final|executive))/.exec(p)?.[1].toUpperCase() || null);
const COURSE_SQL = (col) => `(${col} GLOB '/ca/*' OR ${col} GLOB '/cs/*' OR ${col} GLOB '/cma/*' OR ${col} GLOB '/12th/*' OR ${col} GLOB '/ca-inter*' OR ${col} GLOB '/ca-foundation*' OR ${col} GLOB '/cma-inter*' OR ${col} GLOB '/cma-final*' OR ${col} GLOB '/cs-executive*')`;
const REDIRECTS = { "/ca-inter/": "/ca/#inter", "/ca-foundation-rrgular/": "/ca/#foundation", "/ca-foundation-revision/": "/ca/#foundation", "/cs-executive/": "/cs/", "/cma-inter/": "/cma/#inter", "/cma-final/": "/cma/#final", "/cma-final-sfm-fast-strack/": "/cma/#final", "/cs-harshwardhan-gaikwad/": "/about-us/", "/cma-kapil-talreja/": "/about-us/#faculty", "/courses/": "/#courses", "/gallery/": "/about-us/#gallery", "/more-services/": "/contact-us/" };
const ORDER_STATUSES = ["new", "confirmed", "paid", "dispatched", "delivered", "cancelled"];
const LEAD_STATUSES = ["new", "contacted", "demo booked", "admitted", "not interested"];
const str = (v, n = 200) => (v == null ? "" : String(v)).slice(0, n).trim();
const idOk = (v) => typeof v === "string" && /^[\w-]{6,64}$/.test(v);
const DAY = 864e5;

function send(res, code, body, headers = {}) {
  const isObj = typeof body === "object" && !Buffer.isBuffer(body);
  res.writeHead(code, { "Content-Type": isObj ? "application/json; charset=utf-8" : "text/plain; charset=utf-8", "Cache-Control": "no-store", ...headers });
  res.end(isObj ? JSON.stringify(body) : body);
}
async function readBody(req, limit = 64 * 1024) {
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > limit) throw Object.assign(new Error("Too large"), { code: 413 }); chunks.push(c); }
  const raw = Buffer.concat(chunks).toString("utf8");
  try { return raw ? JSON.parse(raw) : {}; } catch { throw Object.assign(new Error("Bad JSON"), { code: 400 }); }
}
function parseUA(ua = "") {
  const device = /iPad|Tablet/i.test(ua) ? "Tablet" : /Mobi|Android|iPhone/i.test(ua) ? "Mobile" : "Desktop";
  const browser = /Edg\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Other";
  const av = /Android (\d+)/.exec(ua), iv = /OS (\d+)_/.exec(ua);
  const os = /Android/.test(ua) ? "Android" + (av ? " " + av[1] : "") : /iPhone|iPad|iOS/.test(ua) ? "iOS" + (iv ? " " + iv[1] : "") : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "Other";
  const am = /Android [\d.]+; ([^;)]+?)(?: Build|\))/.exec(ua);
  const model = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : am && am[1] !== "K" ? am[1].trim().slice(0, 40) : "";
  return { device, browser, os, model };
}
function classifySource(ref, utm) {
  const s = (utm.source || "").toLowerCase();
  if (s) {
    if (s.includes("insta")) return "Instagram";
    if (s.includes("youtube") || s === "yt") return "YouTube";
    if (s.includes("whatsapp") || s === "wa") return "WhatsApp";
    if (s.includes("facebook") || s === "fb") return "Facebook";
    if (s.includes("google")) return utm.medium && /cpc|paid|ads/.test(utm.medium) ? "Google Ads" : "Google";
    return "Campaign: " + s.slice(0, 30);
  }
  if (!ref) return "Direct";
  let host = ""; try { host = new URL(ref).hostname.replace(/^www\./, ""); } catch { return "Direct"; }
  if (host.endsWith("hgpaclasses.com") || host === "localhost") return "Direct";
  if (/google\./.test(host)) return "Google";
  if (/bing\.|duckduckgo|yahoo\./.test(host)) return "Other search";
  if (/instagram/.test(host)) return "Instagram";
  if (/youtube|youtu\.be/.test(host)) return "YouTube";
  if (/whatsapp|wa\.me/.test(host)) return "WhatsApp";
  if (/facebook|fb\./.test(host)) return "Facebook";
  return "Referral: " + host;
}

/* ---------------- rate limiting ---------------- */
const hits = new Map();
function limited(key, max, windowMs) {
  const now = Date.now(); const h = hits.get(key) || [];
  const recent = h.filter((t) => now - t < windowMs); recent.push(now); hits.set(key, recent);
  return recent.length > max;
}
setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (!v.some((t) => now - t < 36e5)) hits.delete(k); }, 6e5).unref();
const ipOf = (req) => (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket.remoteAddress || "";

/* ---------------- admin sessions ---------------- */
const adminTokens = new Map(); // token -> expiry
const cookie = (req, name) => (req.headers.cookie || "").split(/;\s*/).map((c) => c.split("=")).find(([k]) => k === name)?.[1];
function isAdmin(req) {
  const t = cookie(req, "hgpa_admin"); const exp = t && adminTokens.get(t);
  if (!exp || exp < Date.now()) return false;
  return true;
}

/* ---------------- tracking: write ---------------- */
const upsertVisitor = q(`INSERT INTO visitors(id, first_seen, last_seen, device, browser, os, first_source, landing, utm_campaign)
  VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET last_seen=excluded.last_seen`);
const upsertSession = q(`INSERT INTO sessions(id, visitor_id, started, last_active, source, referrer, landing, device, utm_source, utm_medium, utm_campaign)
  VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET last_active=excluded.last_active`);
const insEvent = q(`INSERT INTO events(ts, visitor_id, session_id, type, path, target, active_ms, value, product_id, is_demo) VALUES(?,?,?,?,?,?,?,?,?,?)`);
const EVENT_TYPES = new Set(["pageview", "heartbeat", "scroll", "click", "form_start", "popup_open", "product_view", "order_start", "lead", "order"]);

function collect(body, req) {
  const { vid, sid } = body;
  if (!idOk(vid) || !idOk(sid) || !Array.isArray(body.events)) return;
  const now = Date.now();
  const ua = parseUA(req.headers["user-agent"]);
  const utm = body.utm || {};
  const ref = str(body.ref, 300);
  const landing = str(body.landing, 200) || "/";
  const source = classifySource(ref, utm);
  upsertVisitor.run(vid, now, now, ua.device, ua.browser, ua.os, source, landing, str(utm.campaign, 60) || null);
  upsertSession.run(sid, vid, now, now, source, ref, landing, ua.device, str(utm.source, 60), str(utm.medium, 60), str(utm.campaign, 60));
  q(`UPDATE visitors SET device=?, browser=?, os=?, model=COALESCE(NULLIF(?,''),model), screen=COALESCE(NULLIF(?,''),screen), lang=COALESCE(NULLIF(?,''),lang) WHERE id=?`)
    .run(ua.device, ua.browser, ua.os, ua.model, /^\d{2,5}x\d{2,5}$/.test(body.screen || "") ? body.screen : "", str(body.lang, 20), vid);
  for (const e of body.events.slice(0, 50)) {
    if (!EVENT_TYPES.has(e.type) || e.type === "lead" || e.type === "order") continue; // lead/order only via their own endpoints
    const ts = Math.min(now, Math.max(now - 10 * 60e3, Number(e.t) || now));
    insEvent.run(ts, vid, sid, e.type, str(e.path, 200), str(e.target, 60) || null,
      e.type === "heartbeat" ? Math.min(Math.max(0, Number(e.ms) || 0), 60e3) : 0,
      e.type === "scroll" ? Math.min(100, Math.max(0, Number(e.value) || 0)) : null,
      str(e.product, 64) || null, 0);
  }
}

function identify(vid, { name, email, phone, course }) {
  if (!idOk(vid)) return;
  q(`UPDATE visitors SET name=COALESCE(NULLIF(?,''),name), email=COALESCE(NULLIF(?,''),email), phone=COALESCE(NULLIF(?,''),phone), course=COALESCE(NULLIF(?,''),course) WHERE id=?`)
    .run(name || "", email || "", phone || "", course || "", vid);
}

/* ---------------- analytics: read ---------------- */
// Interest score (0–100): how likely this visitor is to take admission / buy, from what they did on the site.
const SCORE_RULES = [
  ["Time on site", 25, (a) => Math.min(25, (a.active_ms / 60000) * 5)],          // 5 pts per engaged minute
  ["Pages explored", 15, (a) => Math.min(15, a.pages * 2.5)],
  ["Return visits", 15, (a) => Math.min(15, (a.sessions - 1) * 5)],
  ["Course pages viewed", 10, (a) => Math.min(10, a.course_pages * 5)],
  ["Started a form", 8, (a) => (a.form_start ? 8 : 0)],
  ["WhatsApp / call click", 12, (a) => (a.contact ? 12 : 0)],
  ["Books & notes viewed", 10, (a) => Math.min(10, a.product_views * 3)],
  ["Started an order", 8, (a) => (a.order_start ? 8 : 0)],
  ["Submitted enquiry", 20, (a) => (a.lead ? 20 : 0)],
  ["Placed an order", 20, (a) => (a.ordered ? 20 : 0)],
];
const scoreOf = (a) => Math.min(100, Math.round(SCORE_RULES.reduce((s, [, , f]) => s + f(a), 0)));
const tierOf = (s) => (s >= 70 ? "Hot" : s >= 40 ? "Warm" : "Cold");
const actionOf = (s, a) => (a.lead || a.ordered ? (s >= 70 ? "Call today" : "Follow up this week") : s >= 70 ? "Retarget – high intent, no contact yet" : s >= 40 ? "Nurture with demo offer" : "Low priority");

const AGG_SQL = `SELECT e.visitor_id AS id,
  SUM(e.type='pageview') AS pages, SUM(e.active_ms) AS active_ms, COUNT(DISTINCT e.session_id) AS sessions,
  COUNT(DISTINCT CASE WHEN e.type='pageview' AND ${COURSE_SQL('e.path')} THEN e.path END) AS course_pages,
  MAX(e.type='form_start') AS form_start, MAX(e.type='click' AND e.target IN ('whatsapp','call')) AS contact,
  SUM(e.type='product_view') AS product_views, MAX(e.type='order_start') AS order_start,
  MAX(e.type='lead') AS lead, MAX(e.type='order') AS ordered, MAX(e.value) AS max_scroll,
  MIN(e.ts) AS first_ts, MAX(e.ts) AS last_ts,
  v.name, v.email, v.phone, v.course, v.device, v.browser, v.os, v.first_source, v.first_seen, v.is_demo
  FROM events e JOIN visitors v ON v.id=e.visitor_id WHERE e.ts>=? AND e.ts<? GROUP BY e.visitor_id`;

function coursesOf(vid, from, to) {
  return q(`SELECT DISTINCT path FROM events WHERE visitor_id=? AND type='pageview' AND ts>=? AND ts<? AND ${COURSE_SQL('path')}`).all(vid, from, to).map((r) => courseOf(r.path)).filter((c, i, a) => c && a.indexOf(c) === i);
}
function visitorRows(from, to) {
  return q(AGG_SQL).all(from, to).map((a) => {
    const score = scoreOf(a);
    return { ...a, score, tier: tierOf(score), action: actionOf(score, a), active_ms: a.active_ms || 0 };
  });
}
const rangeOf = (u) => {
  const days = Math.min(365, Math.max(1, Number(u.searchParams.get("days")) || 30));
  const to = Date.now(); return { days, from: to - days * DAY, to };
};
const IST = 19800; // seconds
const dayKey = (col = "ts") => `date(${col}/1000 + ${IST}, 'unixepoch')`;
function dayList(from, to) {
  const d = (t) => new Date(t + IST * 1000).toISOString().slice(0, 10);
  const out = []; for (let t = from; t < to; t += DAY) out.push(d(t));
  out.push(d(to - 1));
  return [...new Set(out)].slice(-Math.ceil((to - from) / DAY));
}

function overview(from, to, days) {
  const prevFrom = from - (to - from);
  const kpi = (f, t) => {
    const vr = visitorRows(f, t);
    const sess = q(`SELECT COUNT(*) n FROM sessions WHERE started>=? AND started<?`).get(f, t).n;
    const pv = q(`SELECT COUNT(*) n FROM events WHERE type='pageview' AND ts>=? AND ts<?`).get(f, t).n;
    const active = vr.reduce((s, r) => s + r.active_ms, 0);
    const bounce = q(`SELECT COUNT(*) n FROM (SELECT session_id, SUM(type='pageview') p, SUM(active_ms) a FROM events WHERE ts>=? AND ts<? GROUP BY session_id HAVING p<=1 AND a<10000)`).get(f, t).n;
    const leads = q(`SELECT COUNT(*) n FROM leads WHERE ts>=? AND ts<?`).get(f, t).n;
    const ord = q(`SELECT COUNT(*) n, COALESCE(SUM(amount),0) amt FROM orders WHERE ts>=? AND ts<? AND status!='cancelled'`).get(f, t);
    const returning = vr.filter((r) => r.first_seen < f || r.sessions > 1).length;
    return {
      visitors: vr.length, returning, sessions: sess, pageviews: pv,
      avg_time_s: sess ? Math.round(active / sess / 1000) : 0,
      bounce_rate: sess ? Math.round((bounce / sess) * 100) : 0,
      leads, conversion: vr.length ? +((leads / vr.length) * 100).toFixed(1) : 0,
      orders: ord.n, revenue: ord.amt, hot: vr.filter((r) => r.tier === "Hot").length,
      _rows: vr,
    };
  };
  const cur = kpi(from, to); const prev = kpi(prevFrom, from);
  const rows = cur._rows; delete cur._rows; delete prev._rows;

  const labels = dayList(from, to);
  const byDay = (sql) => { const m = Object.fromEntries(q(sql).all(from, to).map((r) => [r.d, r.n])); return labels.map((d) => m[d] || 0); };
  const daily = {
    labels,
    visitors: byDay(`SELECT ${dayKey()} d, COUNT(DISTINCT visitor_id) n FROM events WHERE ts>=? AND ts<? GROUP BY d`),
    leads: byDay(`SELECT ${dayKey()} d, COUNT(*) n FROM leads WHERE ts>=? AND ts<? GROUP BY d`),
    orders: byDay(`SELECT ${dayKey()} d, COUNT(*) n FROM orders WHERE ts>=? AND ts<? AND status!='cancelled' GROUP BY d`),
  };
  const engaged = rows.filter((r) => r.active_ms >= 30000).length;
  const intent = rows.filter((r) => r.form_start || r.contact || r.order_start).length;
  const converted = rows.filter((r) => r.lead || r.ordered).length;
  const funnel = [["Visited the site", rows.length], ["Engaged 30s+", engaged], ["Showed intent (form, call, WhatsApp, order)", intent], ["Became a lead or ordered", converted]];

  const sources = q(`SELECT source k, COUNT(DISTINCT visitor_id) n FROM sessions WHERE started>=? AND started<? GROUP BY source ORDER BY n DESC LIMIT 8`).all(from, to);
  const devices = q(`SELECT device k, COUNT(*) n FROM visitors WHERE id IN (SELECT DISTINCT visitor_id FROM events WHERE ts>=? AND ts<?) GROUP BY device ORDER BY n DESC`).all(from, to);
  const courseViewsMap = q(`SELECT path, COUNT(DISTINCT visitor_id) n FROM events WHERE type='pageview' AND ts>=? AND ts<? AND ${COURSE_SQL('path')} GROUP BY path`).all(from, to).reduce((m, r) => { const k = courseOf(r.path); if (k) m[k] = (m[k] || 0) + r.n; return m; }, {});
  const courseViews = Object.entries(courseViewsMap).map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n);
  const leadCourses = q(`SELECT COALESCE(NULLIF(course,''),'Not specified') k, COUNT(*) n FROM leads WHERE ts>=? AND ts<? GROUP BY k ORDER BY n DESC LIMIT 8`).all(from, to);
  const hours = Array(24).fill(0);
  q(`SELECT CAST(strftime('%H', ts/1000 + ${IST}, 'unixepoch') AS INTEGER) h, COUNT(*) n FROM events WHERE type='pageview' AND ts>=? AND ts<? GROUP BY h`).all(from, to).forEach((r) => (hours[r.h] = r.n));
  const tiers = ["Hot", "Warm", "Cold"].map((t) => ({ k: t, n: rows.filter((r) => r.tier === t).length }));
  const hotList = rows.filter((r) => r.tier === "Hot").sort((a, b) => b.score - a.score || b.last_ts - a.last_ts).slice(0, 8).map(slimVisitor(from, to));
  const liveSince = Date.now() - 5 * 60e3;
  const live = q(`SELECT e.visitor_id id, e.path, MAX(e.ts) ts, v.name, v.email, v.phone, v.device FROM events e JOIN visitors v ON v.id=e.visitor_id WHERE e.ts>=? AND e.type IN ('pageview','heartbeat') GROUP BY e.visitor_id ORDER BY ts DESC LIMIT 20`).all(liveSince);
  return { days, live, kpi: cur, prev, daily, funnel, sources, devices, courseViews, leadCourses, hours, tiers, hotList };
}
const slimVisitor = (from, to) => (r) => ({
  id: r.id, name: r.name, email: r.email, phone: r.phone, score: r.score, tier: r.tier, action: r.action,
  active_s: Math.round(r.active_ms / 1000), pages: r.pages, sessions: r.sessions, source: r.first_source, device: r.device,
  last_ts: r.last_ts, first_seen: r.first_seen, lead: !!r.lead, ordered: !!r.ordered, courses: coursesOf(r.id, from, to), course: r.course,
});

function visitorDetail(id) {
  const v = q(`SELECT * FROM visitors WHERE id=?`).get(id);
  if (!v) return null;
  const a = q(AGG_SQL.replace("GROUP BY e.visitor_id", "AND e.visitor_id=? GROUP BY e.visitor_id")).get(0, Date.now() + DAY, id) || {};
  const score = scoreOf(a);
  const breakdown = SCORE_RULES.map(([label, max, f]) => ({ label, max, pts: Math.round(f(a)) }));
  const sessions = q(`SELECT s.id, s.started, s.source, s.landing, s.device, (SELECT SUM(active_ms) FROM events WHERE session_id=s.id) active_ms FROM sessions s WHERE visitor_id=? ORDER BY started DESC LIMIT 30`).all(id);
  const pages = q(`SELECT path, COUNT(*) views, (SELECT COALESCE(SUM(active_ms),0) FROM events h WHERE h.visitor_id=e.visitor_id AND h.path=e.path) active_ms, MAX(ts) last FROM events e WHERE visitor_id=? AND type='pageview' GROUP BY path ORDER BY active_ms DESC`).all(id);
  const timeline = q(`SELECT ts, type, path, target, product_id, value, session_id FROM events WHERE visitor_id=? AND type NOT IN ('heartbeat','scroll') ORDER BY ts DESC LIMIT 200`).all(id);
  const products = Object.fromEntries(q(`SELECT id, title FROM products`).all().map((p) => [p.id, p.title]));
  timeline.forEach((t) => { if (t.product_id) t.product = products[t.product_id] || t.product_id; });
  const leads = q(`SELECT * FROM leads WHERE visitor_id=? ORDER BY ts DESC`).all(id);
  const orders = q(`SELECT * FROM orders WHERE visitor_id=? ORDER BY ts DESC`).all(id);
  return { visitor: v, score, tier: tierOf(score), action: actionOf(score, a), agg: { ...a, active_ms: a.active_ms || 0 }, breakdown, sessions, pages, timeline, leads, orders };
}

function storeStats(from, to) {
  const products = q(`SELECT * FROM products ORDER BY sort, created DESC`).all();
  const stat = (type) => Object.fromEntries(q(`SELECT product_id k, COUNT(*) n, COUNT(DISTINCT visitor_id) u FROM events WHERE type=? AND ts>=? AND ts<? AND product_id IS NOT NULL GROUP BY product_id`).all(type, from, to).map((r) => [r.k, r]));
  const views = stat("product_view"), starts = stat("order_start");
  const ords = Object.fromEntries(q(`SELECT product_id k, COUNT(*) n, SUM(qty) qty, SUM(amount) amt FROM orders WHERE ts>=? AND ts<? AND status!='cancelled' GROUP BY product_id`).all(from, to).map((r) => [r.k, r]));
  const perProduct = products.map((p) => {
    const v = views[p.id] || {}, s = starts[p.id] || {}, o = ords[p.id] || {};
    return { id: p.id, title: p.title, type: p.type, course: p.course, price: p.price, active: p.active,
      views: v.n || 0, viewers: v.u || 0, order_starts: s.u || 0, orders: o.n || 0, qty: o.qty || 0, revenue: o.amt || 0,
      conversion: v.u ? +(((o.n || 0) / v.u) * 100).toFixed(1) : 0, abandoned: Math.max(0, (s.u || 0) - (o.n || 0)) };
  });
  const labels = dayList(from, to);
  const m = Object.fromEntries(q(`SELECT ${dayKey()} d, COUNT(*) n FROM orders WHERE ts>=? AND ts<? AND status!='cancelled' GROUP BY d`).all(from, to).map((r) => [r.d, r.n]));
  const statusCounts = q(`SELECT status k, COUNT(*) n FROM orders WHERE ts>=? AND ts<? GROUP BY status`).all(from, to);
  // who looked at which product
  const interest = q(`SELECT e.visitor_id, e.product_id, COUNT(*) views, MAX(e.ts) last,
      (SELECT COUNT(*) FROM events x WHERE x.visitor_id=e.visitor_id AND x.product_id=e.product_id AND x.type='order_start' AND x.ts>=?) started,
      (SELECT COUNT(*) FROM orders o WHERE o.visitor_id=e.visitor_id AND o.product_id=e.product_id AND o.status!='cancelled') ordered,
      v.name, v.email, v.phone
    FROM events e JOIN visitors v ON v.id=e.visitor_id WHERE e.type='product_view' AND e.ts>=? AND e.ts<? GROUP BY e.visitor_id, e.product_id ORDER BY last DESC LIMIT 300`).all(from, from, to);
  const titles = Object.fromEntries(products.map((p) => [p.id, p.title]));
  interest.forEach((r) => (r.product = titles[r.product_id] || "(deleted product)"));
  const orders = q(`SELECT * FROM orders WHERE ts>=? AND ts<? ORDER BY ts DESC LIMIT 500`).all(from, to);
  const tot = perProduct.reduce((a, p) => ({ views: a.views + p.views, viewers: a.viewers + p.viewers, starts: a.starts + p.order_starts, orders: a.orders + p.orders, revenue: a.revenue + p.revenue }), { views: 0, viewers: 0, starts: 0, orders: 0, revenue: 0 });
  return { totals: tot, perProduct, daily: { labels, orders: labels.map((d) => m[d] || 0) }, statusCounts, interest, orders, statuses: ORDER_STATUSES };
}

function pagesStats(from, to) {
  const pages = q(`SELECT path, COUNT(*) views, COUNT(DISTINCT visitor_id) visitors FROM events WHERE type='pageview' AND ts>=? AND ts<? GROUP BY path ORDER BY views DESC LIMIT 40`).all(from, to);
  const time = Object.fromEntries(q(`SELECT path, SUM(active_ms) ms FROM events WHERE type='heartbeat' AND ts>=? AND ts<? GROUP BY path`).all(from, to).map((r) => [r.path, r.ms]));
  const scroll = Object.fromEntries(q(`SELECT path, AVG(m) s FROM (SELECT path, session_id, MAX(value) m FROM events WHERE type='scroll' AND ts>=? AND ts<? GROUP BY path, session_id) GROUP BY path`).all(from, to).map((r) => [r.path, r.s]));
  const landing = q(`SELECT landing k, COUNT(*) n FROM sessions WHERE started>=? AND started<? GROUP BY landing ORDER BY n DESC LIMIT 10`).all(from, to);
  const sources = q(`SELECT source k, COUNT(*) sessions, COUNT(DISTINCT visitor_id) visitors FROM sessions WHERE started>=? AND started<? GROUP BY source ORDER BY sessions DESC`).all(from, to);
  const campaigns = q(`SELECT utm_campaign k, utm_source src, COUNT(*) n FROM sessions WHERE started>=? AND started<? AND utm_campaign!='' AND utm_campaign IS NOT NULL GROUP BY k, src ORDER BY n DESC LIMIT 15`).all(from, to);
  const clicks = q(`SELECT target k, COUNT(*) n FROM events WHERE type='click' AND ts>=? AND ts<? GROUP BY target ORDER BY n DESC`).all(from, to);
  const browsers = q(`SELECT browser k, COUNT(*) n FROM visitors WHERE id IN (SELECT DISTINCT visitor_id FROM events WHERE ts>=? AND ts<?) GROUP BY browser ORDER BY n DESC`).all(from, to);
  return { pages: pages.map((p) => ({ ...p, avg_time_s: Math.round((time[p.path] || 0) / Math.max(1, p.views) / 1000), avg_scroll: Math.round(scroll[p.path] || 0) })), landing, sources, campaigns, clicks, browsers };
}

const csv = (rows) => {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  const cell = (v) => { const s = v == null ? "" : String(v); return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" : "") + s.replace(/"/g, '""')}"` : s; };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\n");
};

/* ---------------- products ---------------- */
async function saveImage(dataUrl) {
  const m = /^data:image\/(png|jpe?g|webp);base64,(.+)$/.exec(dataUrl || "");
  if (!m) return null;
  const buf = Buffer.from(m[2], "base64");
  if (buf.length > 3 * 1024 * 1024) throw Object.assign(new Error("Image larger than 3 MB"), { code: 413 });
  const name = randomUUID() + "." + (m[1] === "jpeg" ? "jpg" : m[1]);
  await writeFile(join(UPLOADS, name), buf);
  return "/uploads/" + name;
}
async function productFromBody(b, existing = {}) {
  const image = b.imageData ? await saveImage(b.imageData) : str(b.image, 300) || existing.image || "";
  return {
    title: str(b.title, 140), type: b.type === "notes" ? "notes" : "book", course: str(b.course, 60),
    price: Math.max(0, Math.round(Number(b.price) || 0)), mrp: Math.max(0, Math.round(Number(b.mrp) || 0)),
    description: str(b.description, 1500), image, format: str(b.format, 60), active: b.active === false || b.active === 0 ? 0 : 1, sort: Math.round(Number(b.sort) || 0),
  };
}

/* ---------------- static files ---------------- */
async function serveFile(res, base, p) {
  const file = normalize(join(base, p));
  if (!file.startsWith(base)) return false;
  try {
    const b = await readFile(file);
    const ext = extname(file);
    res.writeHead(200, { "Content-Type": TYPES[ext] || "application/octet-stream", "Cache-Control": ext === ".html" || ext === ".js" || ext === ".css" || base === ADMIN ? "no-cache" : "public, max-age=3600", "X-Content-Type-Options": "nosniff" });
    res.end(b); return true;
  } catch { return false; }
}

/* ---------------- router ---------------- */
async function handle(req, res) {
  const u = new URL(req.url, "http://x");
  const p = decodeURIComponent(u.pathname);
  const m = req.method;
  const ip = ipOf(req);

  /* ---- public API ---- */
  if (p === "/api/collect" && m === "POST") {
    if (limited("c" + ip, 240, 60e3)) return send(res, 429, { ok: false });
    collect(await readBody(req), req); return send(res, 204, "");
  }
  if (p === "/api/lead" && m === "POST") {
    if (limited("l" + ip, 10, 60e3)) return send(res, 429, { ok: false });
    const b = await readBody(req);
    if (b.botcheck) return send(res, 200, { ok: true });
    const lead = { name: str(b.name, 80), phone: str(b.phone, 20).replace(/[^\d+]/g, ""), email: str(b.email, 120), course: str(b.course, 80), branch: str(b.branch, 80), message: str(b.message, 1000) };
    if (lead.name.length < 2 || !/^(\+?91)?[6-9]\d{9}$/.test(lead.phone)) return send(res, 400, { ok: false, error: "Invalid name or phone" });
    const vid = idOk(b.vid) ? b.vid : null;
    q(`INSERT INTO leads(id, ts, visitor_id, form, name, phone, email, course, branch, message, page) VALUES(?,?,?,?,?,?,?,?,?,?,?)`)
      .run(randomUUID(), Date.now(), vid, str(b.form, 30), lead.name, lead.phone, lead.email, lead.course, lead.branch, lead.message, str(b.page, 200));
    if (vid) { identify(vid, lead); if (idOk(b.sid)) insEvent.run(Date.now(), vid, b.sid, "lead", str(b.path, 200), str(b.form, 30), 0, null, null, 0); }
    return send(res, 200, { ok: true });
  }
  if (p === "/api/activity" && m === "GET") {
    // Real recent enquiries/orders for the site toast. No names or contact details leave the server.
    const since = Date.now() - 3 * 864e5;
    const city = (s) => { const mm = /City: ([^\n]{2,30})/.exec(s || ""); return mm ? mm[1].trim() : ""; };
    const leads = q(`SELECT ts, course, message FROM leads WHERE ts>=? AND is_demo=0 ORDER BY ts DESC LIMIT 6`).all(since)
      .map((r) => ({ kind: "lead", ts: r.ts, course: r.course || "", city: city(r.message) }));
    const orders = q(`SELECT ts, product_title, city FROM orders WHERE ts>=? AND is_demo=0 ORDER BY ts DESC LIMIT 4`).all(since)
      .map((r) => ({ kind: "order", ts: r.ts, product: r.product_title || "", city: (r.city || "").slice(0, 30) }));
    return send(res, 200, [...leads, ...orders].sort((a, b) => b.ts - a.ts), { "Cache-Control": "public, max-age=120" });
  }
  if (p === "/api/products" && m === "GET") {
    return send(res, 200, q(`SELECT id, title, type, course, price, mrp, description, image, format FROM products WHERE active=1 ORDER BY sort, created DESC`).all(), { "Cache-Control": "public, max-age=60" });
  }
  if (p === "/api/orders" && m === "POST") {
    if (limited("o" + ip, 8, 60e3)) return send(res, 429, { ok: false });
    const b = await readBody(req);
    if (b.botcheck) return send(res, 200, { ok: true });
    const prod = q(`SELECT * FROM products WHERE id=? AND active=1`).get(str(b.product_id, 64));
    if (!prod) return send(res, 400, { ok: false, error: "Product not available" });
    const o = { name: str(b.name, 80), phone: str(b.phone, 20).replace(/[^\d+]/g, ""), email: str(b.email, 120), address: str(b.address, 400), city: str(b.city, 60), pin: str(b.pin, 10) };
    const qty = Math.min(20, Math.max(1, Math.round(Number(b.qty) || 1)));
    if (o.name.length < 2 || !/^(\+?91)?[6-9]\d{9}$/.test(o.phone)) return send(res, 400, { ok: false, error: "Please enter your name and a valid mobile number." });
    if (prod.type === "book" && (o.address.length < 8 || !/^\d{6}$/.test(o.pin))) return send(res, 400, { ok: false, error: "Please enter your delivery address and 6-digit PIN code." });
    const id = "HG" + Date.now().toString(36).toUpperCase();
    const vid = idOk(b.vid) ? b.vid : null;
    q(`INSERT INTO orders(id, ts, visitor_id, product_id, product_title, qty, amount, name, phone, email, address, city, pin) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(id, Date.now(), vid, prod.id, prod.title, qty, prod.price * qty, o.name, o.phone, o.email, o.address, o.city, o.pin);
    if (vid) { identify(vid, { ...o, course: prod.course }); if (idOk(b.sid)) insEvent.run(Date.now(), vid, b.sid, "order", "/books/", null, 0, null, prod.id, 0); }
    return send(res, 200, { ok: true, order_id: id, amount: prod.price * qty, title: prod.title, qty });
  }

  /* ---- admin API ---- */
  if (p === "/api/admin/login" && m === "POST") {
    if (limited("a" + ip, 6, 60e3)) return send(res, 429, { ok: false, error: "Too many attempts. Wait a minute." });
    const b = await readBody(req);
    const a = Buffer.from(String(b.password || "")), e = Buffer.from(ADMIN_PASSWORD);
    if (a.length !== e.length || !timingSafeEqual(a, e)) return send(res, 401, { ok: false, error: "Wrong password" });
    const t = randomBytes(24).toString("hex"); adminTokens.set(t, Date.now() + 12 * 36e5);
    const secure = (req.headers["x-forwarded-proto"] || "") === "https" ? "; Secure" : "";
    return send(res, 200, { ok: true }, { "Set-Cookie": `hgpa_admin=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200${secure}` });
  }
  if (p === "/api/admin/logout" && m === "POST") {
    adminTokens.delete(cookie(req, "hgpa_admin"));
    return send(res, 200, { ok: true }, { "Set-Cookie": "hgpa_admin=; Path=/; Max-Age=0" });
  }
  if (p.startsWith("/api/admin/")) {
    if (!isAdmin(req)) return send(res, 401, { ok: false, error: "Login required" });
    if (m !== "GET" && req.headers["x-hgpa-admin"] !== "1") return send(res, 403, { ok: false }); // CSRF guard
    const { days, from, to } = rangeOf(u);
    const route = p.slice("/api/admin/".length);
    if (route === "me") return send(res, 200, { ok: true, leadStatuses: LEAD_STATUSES, orderStatuses: ORDER_STATUSES, scoreRules: SCORE_RULES.map(([l, mx]) => [l, mx]) });
    if (route === "overview") return send(res, 200, overview(from, to, days));
    if (route === "visitors") {
      let rows = visitorRows(from, to);
      const tier = u.searchParams.get("tier"), s = (u.searchParams.get("q") || "").toLowerCase(), known = u.searchParams.get("known");
      if (tier) rows = rows.filter((r) => r.tier === tier);
      if (known === "1") rows = rows.filter((r) => r.email || r.phone);
      if (s) rows = rows.filter((r) => [r.name, r.email, r.phone, r.id].some((x) => (x || "").toLowerCase().includes(s)));
      rows.sort((a, b) => b.score - a.score || b.last_ts - a.last_ts);
      return send(res, 200, { total: rows.length, rows: rows.slice(0, 500).map(slimVisitor(from, to)) });
    }
    if (route.startsWith("visitor/")) { const d = visitorDetail(route.slice(8)); return d ? send(res, 200, d) : send(res, 404, { ok: false }); }
    if (route === "leads" && m === "GET") {
      const scores = Object.fromEntries(visitorRows(0, Date.now() + DAY).map((r) => [r.id, r]));
      const rows = q(`SELECT * FROM leads WHERE ts>=? AND ts<? ORDER BY ts DESC LIMIT 1000`).all(from, to).map((l) => {
        const v = scores[l.visitor_id]; return { ...l, score: v ? v.score : null, tier: v ? v.tier : null, active_s: v ? Math.round(v.active_ms / 1000) : null, pages: v ? v.pages : null, sessions: v ? v.sessions : null };
      });
      return send(res, 200, { rows, statuses: LEAD_STATUSES });
    }
    if (route.startsWith("leads/") && m === "PATCH") {
      const b = await readBody(req);
      if (b.status && !LEAD_STATUSES.includes(b.status)) return send(res, 400, { ok: false });
      q(`UPDATE leads SET status=COALESCE(?,status), notes=COALESCE(?,notes) WHERE id=?`).run(b.status || null, b.notes != null ? str(b.notes, 1000) : null, route.slice(6));
      return send(res, 200, { ok: true });
    }
    if (route === "store") return send(res, 200, storeStats(from, to));
    if (route.startsWith("orders/") && m === "PATCH") {
      const b = await readBody(req);
      if (b.status && !ORDER_STATUSES.includes(b.status)) return send(res, 400, { ok: false });
      q(`UPDATE orders SET status=COALESCE(?,status), notes=COALESCE(?,notes) WHERE id=?`).run(b.status || null, b.notes != null ? str(b.notes, 1000) : null, route.slice(7));
      return send(res, 200, { ok: true });
    }
    if (route === "pages") return send(res, 200, pagesStats(from, to));
    if (route === "products" && m === "GET") return send(res, 200, q(`SELECT * FROM products ORDER BY sort, created DESC`).all());
    if (route === "products" && m === "POST") {
      const b = await readBody(req, 5 * 1024 * 1024); const pr = await productFromBody(b);
      if (!pr.title) return send(res, 400, { ok: false, error: "Title is required" });
      const id = randomUUID();
      q(`INSERT INTO products(id, title, type, course, price, mrp, description, image, format, active, created, sort) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(id, pr.title, pr.type, pr.course, pr.price, pr.mrp, pr.description, pr.image, pr.format, pr.active, Date.now(), pr.sort);
      return send(res, 200, { ok: true, id });
    }
    if (route.startsWith("products/") && (m === "PUT" || m === "DELETE")) {
      const id = route.slice(9); const ex = q(`SELECT * FROM products WHERE id=?`).get(id);
      if (!ex) return send(res, 404, { ok: false });
      if (m === "DELETE") { q(`DELETE FROM products WHERE id=?`).run(id); return send(res, 200, { ok: true }); }
      const pr = await productFromBody(await readBody(req, 5 * 1024 * 1024), ex);
      q(`UPDATE products SET title=?, type=?, course=?, price=?, mrp=?, description=?, image=?, format=?, active=?, sort=? WHERE id=?`)
        .run(pr.title || ex.title, pr.type, pr.course, pr.price, pr.mrp, pr.description, pr.image, pr.format, pr.active, pr.sort, id);
      return send(res, 200, { ok: true });
    }
    if (route === "export") {
      const type = u.searchParams.get("type");
      let rows = [];
      if (type === "leads") rows = q(`SELECT datetime(ts/1000+${IST},'unixepoch') AS date_ist, name, phone, email, course, branch, form, status, notes, message, page FROM leads WHERE ts>=? AND ts<? ORDER BY ts DESC`).all(from, to);
      else if (type === "orders") rows = q(`SELECT id AS order_id, datetime(ts/1000+${IST},'unixepoch') AS date_ist, product_title, qty, amount, status, name, phone, email, address, city, pin, notes FROM orders WHERE ts>=? AND ts<? ORDER BY ts DESC`).all(from, to);
      else if (type === "visitors") rows = visitorRows(from, to).sort((a, b) => b.score - a.score).map((r) => ({ visitor: r.id, name: r.name, email: r.email, phone: r.phone, interest_score: r.score, tier: r.tier, suggested_action: r.action, time_on_site_min: +(r.active_ms / 60000).toFixed(1), pages: r.pages, visits: r.sessions, source: r.first_source, device: r.device, enquired: r.lead ? "yes" : "no", ordered: r.ordered ? "yes" : "no" }));
      else return send(res, 400, { ok: false });
      return send(res, 200, "﻿" + csv(rows), { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="hgpa-${type}-${days}d.csv"` });
    }
    return send(res, 404, { ok: false });
  }

  /* ---- files ---- */
  if (m !== "GET" && m !== "HEAD") return send(res, 405, "Method not allowed");
  if (p.startsWith("/uploads/")) { if (await serveFile(res, UPLOADS, p.slice(9))) return; return send(res, 404, "Not found"); }
  if (p === "/admin" ) { res.writeHead(301, { Location: "/admin/" }); return res.end(); }
  if (p.startsWith("/admin/")) {
    const rel = p.slice(7) || "index.html";
    if (await serveFile(res, ADMIN, rel.endsWith("/") ? rel + "index.html" : rel)) return;
    return send(res, 404, "Not found");
  }
  if (REDIRECTS[p] || REDIRECTS[p + "/"]) { res.writeHead(301, { Location: REDIRECTS[p] || REDIRECTS[p + "/"] }); return res.end(); }
  if (await serveFile(res, PUBLIC, p.endsWith("/") ? p + "index.html" : p)) return;
  if (!extname(p) && await serveFile(res, PUBLIC, p + "/index.html")) return;
  res.writeHead(404, { "Content-Type": TYPES[".html"] });
  res.end(await readFile(join(PUBLIC, "404.html")).catch(() => "Not found"));
}

createServer((req, res) => {
  handle(req, res).catch((e) => {
    if (!res.headersSent) send(res, e.code >= 400 && e.code < 600 ? e.code : 500, { ok: false, error: e.code ? e.message : "Server error" });
    if (!e.code) console.error(e);
  });
}).listen(PORT, () => console.log(`HGPA site: http://localhost:${PORT}   Admin: http://localhost:${PORT}/admin/`));


/* ---------------- demo mirror of the client's live site ----------------
   http://localhost:4174 shows https://www.hgpaclasses.com through this server, with the
   tracking script added, so a visit to their real pages shows up in /admin/.
   For local demos only: nothing is ever posted to their site (form submits are kept here as leads). */
const MIRROR_PORT = Number(process.env.MIRROR_PORT || 4174);
const LIVE = "https://www.hgpaclasses.com";
const MIRROR_TEXT = /^(text\/|application\/(javascript|json|xml|rss\+xml|ld\+json)|image\/svg)/;
const MIRROR_INJECT = `<script>window.HGPA_CONFIG=Object.assign(window.HGPA_CONFIG||{},{API_BASE:""});</script>
<style>
.consent-bar{position:fixed;left:16px;right:16px;bottom:16px;z-index:2147483000;max-width:720px;margin:auto;display:flex;gap:16px;align-items:center;justify-content:space-between;background:#0e1a3a;color:#fff;padding:12px 16px;border-radius:12px;font:14px/1.45 system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.25)}
.consent-bar p{margin:0;color:#fff}.consent-bar a{color:#f0a018}.consent-bar div{display:flex;gap:8px;flex-shrink:0}
.consent-bar .btn{font:600 13px system-ui,sans-serif;padding:8px 14px;border-radius:8px;cursor:pointer;border:1px solid rgba(255,255,255,.35);background:transparent;color:#fff}
.consent-bar .btn--dark{background:#f0a018;border-color:#f0a018;color:#0e1a3a}
#hgpa-demo-badge{position:fixed;left:12px;top:12px;z-index:2147483001;background:#0e1a3a;color:#fff;font:600 12px system-ui,sans-serif;padding:6px 10px;border-radius:999px;opacity:.9;pointer-events:none}
#hgpa-demo-toast{position:fixed;left:50%;top:20px;transform:translateX(-50%);z-index:2147483002;background:#0e1a3a;color:#fff;font:14px system-ui,sans-serif;padding:12px 18px;border-radius:10px;box-shadow:0 8px 30px rgba(0,0,0,.25)}
</style>
<script src="/__hgpa/track.js" defer></script>
<script src="/__hgpa/mirror.js" defer></script>`;

function mirrorRewrite(text, origin) {
  return text
    .replace(/https?:\/\/(www\.)?hgpaclasses\.com/gi, origin)
    .replace(/https?:\\\/\\\/(www\.)?hgpaclasses\.com/gi, origin.replace(/\//g, "\\/"))
    .replace(/\/\/(www\.)?hgpaclasses\.com/gi, origin.replace(/^https?:/, ""));
}

async function mirror(req, res) {
  const u = new URL(req.url, "http://x");
  const p = u.pathname;
  const origin = `http://${req.headers.host || "localhost:" + MIRROR_PORT}`;

  // our own endpoints and scripts
  if (p.startsWith("/api/")) return handle(req, res);
  if (p === "/__hgpa/track.js" || p === "/__hgpa/mirror.js") {
    return serveFile(res, PUBLIC, "/assets/js/" + p.slice(8));
  }

  // never send anything to the client's real site except plain page/asset fetches
  if (req.method !== "GET" && req.method !== "HEAD") {
    for await (const _ of req); // drain
    if (/admin-ajax\.php|wp-json/.test(p)) return send(res, 200, { success: true, data: { message: "Thank you! (demo — not sent)" } });
    return send(res, 200, { ok: true, demo: true });
  }
  if (/^\/(wp-admin|wp-login\.php|xmlrpc\.php)/.test(p) && !p.startsWith("/wp-admin/admin-ajax.php")) return send(res, 403, "Not available in the demo");

  let up;
  try {
    up = await fetch(LIVE + p + u.search, {
      redirect: "manual",
      headers: {
        "user-agent": req.headers["user-agent"] || "Mozilla/5.0",
        "accept": req.headers.accept || "*/*",
        "accept-language": req.headers["accept-language"] || "en-IN",
        "accept-encoding": "gzip, deflate, br",
      },
    });
  } catch (e) {
    return send(res, 502, "Could not reach the live site: " + e.message);
  }

  const headers = {};
  for (const [k, v] of up.headers) {
    if (/^(content-encoding|content-length|transfer-encoding|connection|content-security-policy|strict-transport-security|set-cookie|alt-svc|link)$/i.test(k)) continue;
    headers[k] = k === "location" ? mirrorRewrite(v, origin) : v;
  }
  const type = up.headers.get("content-type") || "";
  if (!MIRROR_TEXT.test(type)) {
    res.writeHead(up.status, headers);
    return res.end(Buffer.from(await up.arrayBuffer()));
  }
  let body = mirrorRewrite(await up.text(), origin);
  if (/text\/html/.test(type)) {
    body = body.includes("</head>") ? body.replace("</head>", MIRROR_INJECT + "</head>") : MIRROR_INJECT + body;
    headers["cache-control"] = "no-store";
  }
  res.writeHead(up.status, headers);
  res.end(body);
}

createServer((req, res) => {
  mirror(req, res).catch((e) => {
    if (!res.headersSent) send(res, e.code >= 400 && e.code < 600 ? e.code : 500, { ok: false, error: e.code ? e.message : "Server error" });
    if (!e.code) console.error(e);
  });
}).listen(MIRROR_PORT, () => console.log(`Demo of live site with tracking: http://localhost:${MIRROR_PORT}`));
