// Reader view: haalt de leesbare tekst uit een artikelpagina.
// Plus-artikels (betaalmuur) worden herkend: dan enkel intro + doorverwijzing.
const { fetchText, stripHtml, decodeEntities } = require('./feeds');

const PAYWALL_HINTS = /(word abonnee|plus-artikel|plusartikel|lees verder met|exclusief voor abonnees|log in om verder te lezen|neem een abonnement|registreer.{0,20}gratis.{0,20}lezen|dit artikel is voorbehouden)/i;
const JUNK = /(cookie|nieuwsbrief|lees ook|lees meer|meer lezen|deel dit artikel|volg ons|advertentie|©|alle rechten voorbehouden|klik hier|download de app)/i;

function meta(html, prop) {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*>`, 'i');
  const tag = html.match(re)?.[0];
  return tag ? decodeEntities(tag.match(/content=["']([^"']*)["']/i)?.[1] || '') : '';
}

function jsonLd(html) {
  const out = [];
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(m[1].trim());
      const stack = Array.isArray(data) ? [...data] : [data];
      while (stack.length) {
        const d = stack.shift();
        if (!d || typeof d !== 'object') continue;
        if (Array.isArray(d['@graph'])) stack.push(...d['@graph']);
        const t = [].concat(d['@type'] || []).join(' ');
        if (/Article|NewsArticle|Report/i.test(t)) out.push(d);
      }
    } catch {}
  }
  return out[0] || null;
}

function extractBlocks(html) {
  let scope = html.replace(/<(script|style|noscript|svg|nav|footer|header|aside|form|iframe)[\s\S]*?<\/\1>/gi, ' ');
  const articles = scope.match(/<article\b[\s\S]*?<\/article>/gi);
  if (articles) scope = articles.sort((a, b) => b.length - a.length)[0];
  const blocks = [];
  for (const m of scope.matchAll(/<(p|h2|h3|blockquote|li)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const text = stripHtml(m[2]);
    const type = m[1].toLowerCase();
    if (type === 'li' && text.length < 60) continue;
    if (type === 'p' && text.length < 50) continue;
    if (text.length < 4 || (JUNK.test(text) || PAYWALL_HINTS.test(text)) && text.length < 200) continue;
    if (blocks.length && blocks[blocks.length - 1].text === text) continue;
    blocks.push({ type: type === 'h3' ? 'h2' : type === 'li' ? 'p' : type, text });
  }
  return blocks;
}

async function readArticle(url) {
  const { text: html, finalUrl } = await fetchText(url, 10000);
  const ld = jsonLd(html);
  const title = meta(html, 'og:title') || stripHtml(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '');
  const image = meta(html, 'og:image');
  const description = meta(html, 'og:description') || meta(html, 'description');
  const author = ld && (Array.isArray(ld.author) ? ld.author.map(a => a.name).filter(Boolean).join(', ') : ld.author?.name) || meta(html, 'author');
  const published = Date.parse(ld?.datePublished || meta(html, 'article:published_time')) || null;

  let blocks = [];
  if (ld?.articleBody && ld.articleBody.length > 400) {
    blocks = ld.articleBody.split(/\n{1,}/).map(t => t.trim()).filter(t => t.length > 1).map(text => ({ type: 'p', text: decodeEntities(text) }));
  }
  if (blocks.length < 3) blocks = extractBlocks(html);

  const bodyLen = blocks.reduce((n, b) => n + b.text.length, 0);
  const paywalled = ld?.isAccessibleForFree === false || ld?.isAccessibleForFree === 'False'
    || (PAYWALL_HINTS.test(html) && bodyLen < 1800) || bodyLen < 500;

  // Cookie-/toestemmingsmuur i.p.v. artikel: dan weten we niet of het gratis is.
  const consent = /myprivacy|consent|cookiewall|privacy-gate/i.test(finalUrl || '') && bodyLen < 800;
  if (paywalled) blocks = blocks.slice(0, 2); // nooit de volledige tekst van een plus-artikel tonen
  return { url, title, image, description, author: author || '', published, blocks, paywalled: consent ? null : paywalled, consent };
}

module.exports = { readArticle, extractBlocks };
