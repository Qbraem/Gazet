// Groepeert artikels over hetzelfde verhaal, over alle kranten heen.

const STOP = new Set(('de het een en van in op te dat die is zijn voor met aan er niet als bij om ook door over naar uit dan nog maar al wat wordt worden werd was waren heeft hebben had zal zullen kan kunnen moet moeten na tot onder tegen tussen zo deze dit hun haar hij zij ze we wij je jij u ons onze mijn zich wel geen meer veel nu hoe waarom wie waar wanneer toch alleen even weer nieuwe nieuw grote groot eerste twee drie jaar jaren dag dagen week uur vandaag gisteren morgen live update video foto fotos interview analyse column opinie lees hier dit zo').split(' '));

const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function stem(w) {
  if (w.length > 6 && w.endsWith('en')) return w.slice(0, -2);
  if (w.length > 5 && (w.endsWith('s') || w.endsWith('e'))) return w.slice(0, -1);
  return w;
}

const toks = s => norm(s).split(/[^a-z0-9]+/).filter(w => w.length > 2 && !STOP.has(w)).map(stem);

function features(a) {
  const title = toks(a.title);
  const desc = toks(a.description).slice(0, 40);
  const entities = [];
  for (const txt of [a.title, a.description.slice(0, 300)]) {
    for (const m of txt.matchAll(/\p{Lu}[\p{L}'-]{1,}(?:[ -]\p{Lu}[\p{L}'-]+)*/gu)) {
      const before = txt.slice(0, m.index).trimEnd();
      if (!before || /[.:!?"“‘'-]$/.test(before)) continue; // hoofdletter door zinsbegin telt niet
      const e = norm(m[0]);
      if (e.length > 2 && !STOP.has(e)) entities.push(e);
    }
  }
  const entWords = new Set(entities.flatMap(e => toks(e)));
  return { content: new Set(title.filter(w => !entWords.has(w))), title: new Set(title), all: new Set([...title, ...desc]), entities: new Set(entities), numbers: new Set(a.title.match(/\b\d{2,}\b/g) || []) };
}

// Woorden matchen ook als samenstelling: "treinstaking" ~ "staking".
const close = (w, v) => w === v || (w.length >= 5 && v.length >= 5 && (w.endsWith(v) || v.endsWith(w) || w.startsWith(v) || v.startsWith(w)));

function fuzzyShared(x, y) {
  let n = 0;
  for (const w of x) { if (y.has(w)) { n++; continue; } for (const v of y) if (close(w, v)) { n += 0.8; break; } }
  return n;
}

function similarity(x, y) {
  const st = fuzzyShared(x.title, y.title);
  const jt = st / (Math.min(x.title.size, y.title.size) || 1);           // overlap op titels
  const sa = fuzzyShared(x.all, y.all);
  const ja = sa / ((x.all.size + y.all.size - sa) || 1);                  // jaccard op titel + intro
  let ent = 0; for (const e of x.entities) if (y.entities.has(e)) ent++;
  let num = 0; for (const n of x.numbers) if (y.numbers.has(n)) num++;
  const score = jt * 0.45 + ja * 0.9 + Math.min(ent, 3) * 0.07 + num * 0.08;
  // Enkel dezelfde namen (bv. "Club Brugge") is te weinig: er moet ook inhoud overlappen.
  return fuzzyShared(x.content, y.content) + fuzzyShared(x.all, y.content) * 0.5 >= 1 ? score : score * 0.6;
}

function cluster(articles, { threshold = 0.38, windowMs = 36 * 3600e3 } = {}) {
  const sorted = [...articles].sort((a, b) => b.date - a.date);
  const feats = new Map(sorted.map(a => [a.id, features(a)]));
  const clusters = [];
  for (const a of sorted) {
    const fa = feats.get(a.id);
    let best = null, bestScore = threshold;
    for (const c of clusters) {
      if (Math.abs(c.date - a.date) > windowMs) continue;
      if (c.sources.has(a.source) && c.items.length >= 3) continue;
      let s = 0;
      for (const m of c.items) s = Math.max(s, similarity(fa, feats.get(m.id)));
      if (c.category && c.category !== a.category) s -= 0.05;
      if (s > bestScore) { bestScore = s; best = c; }
    }
    if (best) { best.items.push(a); best.sources.add(a.source); }
    else clusters.push({ items: [a], sources: new Set([a.source]), date: a.date, category: a.category });
  }
  const now = Date.now();
  return clusters.map(c => {
    // Hoofdartikel: liefst met foto, dan langste intro.
    const lead = [...c.items].sort((a, b) => (!!b.image - !!a.image) || (b.description.length - a.description.length))[0];
    const ageH = (now - Math.max(...c.items.map(i => i.date))) / 3600e3;
    const score = c.sources.size * 3 + c.items.length - Math.max(0, ageH) * 0.35;
    return {
      id: lead.id,
      lead: lead.id,
      items: c.items.map(i => i.id),
      sources: [...c.sources],
      category: lead.category,
      date: Math.max(...c.items.map(i => i.date)),
      score: Math.round(score * 100) / 100,
    };
  }).sort((a, b) => b.score - a.score);
}

module.exports = { cluster, similarity, features };
