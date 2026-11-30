// Ophalen en parsen van RSS/Atom-feeds, zonder externe packages.
const UA = 'Mozilla/5.0 (compatible; GazetReader/0.1; +https://gazet.qbraem.be)';

const NAMED = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', eacute: 'é', egrave: 'è', euml: 'ë',
  ecirc: 'ê', aacute: 'á', agrave: 'à', acirc: 'â', auml: 'ä', iuml: 'ï', icirc: 'î', ouml: 'ö',
  ocirc: 'ô', uuml: 'ü', ucirc: 'û', ccedil: 'ç', Eacute: 'É', rsquo: '’', lsquo: '‘', rdquo: '”',
  ldquo: '“', hellip: '…', ndash: '–', mdash: '—', euro: '€', laquo: '«', raquo: '»', bull: '•'
};

function decodeEntities(s = '') {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      try { return String.fromCodePoint(code); } catch { return m; }
    }
    return NAMED[e] ?? m;
  });
}

const unCdata = (s = '') => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');

function stripHtml(s = '') {
  return decodeEntities(
    unCdata(s)
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  ).replace(/\s+/g, ' ').trim();
}

function first(block, names) {
  for (const n of names) {
    const re = new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`, 'i');
    const m = block.match(re);
    if (m) return unCdata(m[1]).trim();
  }
  return '';
}

function attr(block, tagRe, attrName) {
  const re = new RegExp(`<${tagRe}\\b[^>]*?\\b${attrName}=["']([^"']+)["'][^>]*>`, 'i');
  const m = block.match(re);
  return m ? decodeEntities(m[1]) : '';
}

function findImage(block) {
  const candidates = [
    attr(block, 'media:content', 'url'),
    attr(block, 'media:thumbnail', 'url'),
    /<enclosure\b[^>]*type=["']image/i.test(block) ? attr(block, 'enclosure', 'url') : '',
  ];
  const html = unCdata(first(block, ['content:encoded', 'description', 'summary', 'content']));
  const img = decodeEntities(html).match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i);
  if (img) candidates.push(img[1]);
  return candidates.find(u => u && /^https?:\/\//.test(u)) || '';
}

function parseFeed(xml, source) {
  const items = [];
  const blocks = xml.match(/<item\b[\s\S]*?<\/item>/gi) || xml.match(/<entry\b[\s\S]*?<\/entry>/gi) || [];
  for (const b of blocks) {
    const title = stripHtml(first(b, ['title']));
    let link = stripHtml(first(b, ['link']));
    if (!link) {
      const tags = [...b.matchAll(/<link\b[^>]*>/gi)].map(m => m[0]);
      const alt = tags.find(t => !/\brel=/.test(t) || /\brel=["']alternate/.test(t));
      link = alt ? decodeEntities(alt.match(/href=["']([^"']+)/i)?.[1] || '') : '';
    }
    if (!title || !link) continue;
    const dateStr = first(b, ['pubDate', 'dc:date', 'published', 'updated']);
    const date = Date.parse(dateStr) || Date.now();
    const cats = [...b.matchAll(/<category\b[^>]*?(?:term=["']([^"']+)["'][^>]*\/?>|>([\s\S]*?)<\/category>)/gi)]
      .map(m => stripHtml(m[1] || m[2] || '')).filter(Boolean);
    const description = stripHtml(first(b, ['description', 'summary', 'content:encoded', 'content'])).slice(0, 420);
    items.push({
      id: hash(link),
      source: source.id,
      title,
      link: link.trim(),
      description,
      image: findImage(b),
      date,
      feedCategories: cats,
    });
  }
  return items;
}

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}

async function fetchText(url, timeoutMs = 9000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal, redirect: 'follow',
      headers: { 'User-Agent': UA, 'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.8, */*;q=0.5', 'Accept-Language': 'nl-BE,nl;q=0.9' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    const head = buf.subarray(0, 1024).toString('latin1');
    const charset = ((res.headers.get('content-type') || '').match(/charset=([\w-]+)/i)?.[1]
      || head.match(/encoding=["']([\w-]+)["']/i)?.[1]
      || head.match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1] || 'utf-8').toLowerCase();
    let text;
    try { text = new TextDecoder(charset).decode(buf); } catch { text = buf.toString('utf8'); }
    return { text, finalUrl: res.url || url };
  } finally { clearTimeout(t); }
}

// Zoekt een RSS-link in de <head> van de homepage van een krant.
async function discoverFeeds(home) {
  const { text, finalUrl } = await fetchText(home);
  const links = [...text.matchAll(/<link\b[^>]*type=["']application\/(?:rss|atom)\+xml["'][^>]*>/gi)]
    .map(m => m[0].match(/href=["']([^"']+)["']/i)?.[1]).filter(Boolean)
    .map(h => new URL(decodeEntities(h), finalUrl).toString());
  return [...new Set(links)];
}

const discovered = new Map(); // sourceId -> feed URLs (per proces onthouden)

async function loadSource(source) {
  const status = { id: source.id, ok: false, count: 0, feeds: [], error: '', tried: [] };
  let feeds = discovered.get(source.id) || source.feeds || [];
  const tryFeeds = async (list) => {
    const out = [];
    for (const url of list) {
      try {
        const { text } = await fetchText(url);
        if (!/<(rss|feed|rdf:RDF)\b/i.test(text)) throw new Error('geen feed');
        const items = parseFeed(text, source);
        if (items.length) {
          out.push(...items); status.feeds.push(url);
          // Diagnose: welke tags/markers zitten in een item (geen inhoud).
          const blocks = text.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || [];
          const tags = new Set(); const markers = {};
          for (const b of blocks.slice(0, 50)) {
            for (const m of b.matchAll(/<([a-zA-Z][\w:.-]*)(\s[^>]*)?>/g)) tags.add(m[1] + (m[2] ? '[' + [...m[2].matchAll(/([\w:-]+)=/g)].map(x => x[1]).join(',') + ']' : ''));
            for (const m of b.matchAll(/\b(plus|premium|paid|betalend|abonnee|abo|locked|isAccessibleForFree|paywall|subscriber)\b[^<"]{0,20}/gi)) markers[m[0].trim().slice(0, 30)] = (markers[m[0].trim().slice(0, 30)] || 0) + 1;
          }
          status.diag = { tags: [...tags].slice(0, 40), markers, cats: [...new Set(items.flatMap(i => i.feedCategories))].slice(0, 25), items: blocks.length };
        }
      } catch (e) { status.error = `${url}: ${e.message}`; status.tried.push(status.error); }
      if (out.length >= 15) break; // één goede feed per krant is genoeg
    }
    return out;
  };
  let items = await tryFeeds(feeds);
  if (!items.length && source.home) {
    try {
      const found = await discoverFeeds(source.home);
      if (found.length) {
        items = await tryFeeds(found.slice(0, 3));
        if (items.length) discovered.set(source.id, status.feeds);
      } else status.error = 'geen RSS gevonden op homepage';
    } catch (e) { status.error = `homepage: ${e.message}`; status.tried.push(status.error); }
  }
  status.ok = items.length > 0;
  status.count = items.length;
  return { items, status };
}

module.exports = { parseFeed, fetchText, loadSource, stripHtml, decodeEntities, hash };
