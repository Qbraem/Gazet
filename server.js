// Gazet — prototype. Eén Node-server, geen dependencies.
// Haalt feeds pas op als iemand de app opent (gratis Render-plan mag slapen).
const http = require('http');
const fs = require('fs');
const path = require('path');
const { loadSource } = require('./lib/feeds');
const { tag, CATEGORIES, REGIONS } = require('./lib/tags');
const { cluster } = require('./lib/cluster');
const { readArticle } = require('./lib/reader');

const PORT = process.env.PORT || 3000;
const SOURCES = JSON.parse(fs.readFileSync(process.env.SOURCES_FILE || path.join(__dirname, 'sources.json'), 'utf8'));
const FRESH_MS = 5 * 60e3;          // na 5 min op de achtergrond verversen
const STALE_MAX_MS = 12 * 3600e3;   // oude cache max. 12 u tonen
const UP_URL = process.env.UPSTASH_REDIS_REST_URL;
const UP_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;
const KEY = 'gazet:feed:v3';

// ---------- cache (geheugen + optioneel Upstash) ----------
let mem = null;          // { at, data }
let refreshing = null;

async function upstash(cmd) {
  if (!UP_URL || !UP_TOKEN) return null;
  try {
    const r = await fetch(UP_URL, { method: 'POST', headers: { Authorization: `Bearer ${UP_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
    return (await r.json()).result ?? null;
  } catch { return null; }
}

async function buildFeed() {
  const results = await Promise.all(SOURCES.map(s => loadSource(s).catch(e => ({ items: [], status: { id: s.id, ok: false, count: 0, error: e.message } }))));
  const seen = new Set();
  const articles = [];
  const cutoff = Date.now() - 3 * 24 * 3600e3;
  for (const r of results) for (const a of r.items) {
    if (seen.has(a.link) || a.date < cutoff) continue;
    seen.add(a.link);
    const t = tag(a);
    delete t.feedCategories;
    articles.push(t);
  }
  const clusters = cluster(articles);
  return {
    updated: Date.now(),
    sources: SOURCES.map(s => ({ id: s.id, name: s.name, short: s.short, home: s.home, reader: s.reader !== false, ...results.find(r => r.status.id === s.id)?.status })),
    categories: CATEGORIES,
    regions: REGIONS,
    articles: Object.fromEntries(articles.map(a => [a.id, a])),
    clusters,
  };
}

function refresh() {
  if (!refreshing) {
    refreshing = buildFeed().then(data => {
      mem = { at: data.updated, data };
      upstash(['SET', KEY, JSON.stringify(data), 'EX', String(STALE_MAX_MS / 1000)]);
      return data;
    }).finally(() => { refreshing = null; });
  }
  return refreshing;
}

async function getFeed() {
  if (!mem) {
    const cached = await upstash(['GET', KEY]);
    if (cached) try { const data = JSON.parse(cached); mem = { at: data.updated, data }; } catch {}
  }
  const age = mem ? Date.now() - mem.at : Infinity;
  if (age < FRESH_MS) return mem.data;
  if (age < STALE_MAX_MS) { refresh().catch(() => {}); return mem.data; } // meteen tonen, achtergrond ververst
  return refresh();
}

// ---------- reader & betaalmuur ----------
const readerCache = new Map();
function allowed(url) {
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) return false;
    return SOURCES.some(s => u.hostname === s.domain || u.hostname.endsWith('.' + s.domain));
  } catch { return false; }
}

// ---------- http ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const PUBLIC = path.join(__dirname, 'public');

function send(res, code, body, type = 'application/json; charset=utf-8', extra = {}) {
  res.writeHead(code, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', ...extra });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  try {
    if (u.pathname === '/api/feed') {
      const data = await getFeed();
      return send(res, 200, data, undefined, { 'Cache-Control': 'public, max-age=60' });
    }
    if (u.pathname === '/api/article') {
      const url = u.searchParams.get('url') || '';
      if (!allowed(url)) return send(res, 400, { error: 'Onbekende bron' });
      const hit = readerCache.get(url);
      if (hit && Date.now() - hit.at < 3600e3) return send(res, 200, hit.data);
      const data = await readArticle(url);
      readerCache.set(url, { at: Date.now(), data });
      if (readerCache.size > 300) readerCache.delete(readerCache.keys().next().value);
      return send(res, 200, data);
    }
    if (u.pathname === '/api/status') {
      const d = mem?.data;
      const per = {};
      if (d) for (const a of Object.values(d.articles)) {
        const p = per[a.source] ||= { plus: 0, gratis: 0, onbekend: 0, voorbeeld: a.link };
        const v = a.paywalled;
        v === true ? p.plus++ : v === false ? p.gratis++ : p.onbekend++;
      }
      return send(res, 200, { updated: d?.updated || null, betaalmuur: per, sources: d?.sources || [], articles: d ? Object.keys(d.articles).length : 0, clusters: d?.clusters.length || 0 });
    }
    if (u.pathname === '/healthz') return send(res, 200, 'ok', 'text/plain');

    let file = path.normalize(path.join(PUBLIC, u.pathname === '/' ? 'index.html' : u.pathname));
    if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(PUBLIC, 'index.html');
    const ext = path.extname(file);
    return send(res, 200, fs.readFileSync(file), TYPES[ext] || 'application/octet-stream', { 'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600' });
  } catch (e) {
    console.error(e);
    return send(res, 502, { error: 'Kon dit niet ophalen', detail: e.message });
  }
});

server.listen(PORT, () => console.log(`Gazet draait op :${PORT}`));
