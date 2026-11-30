// Lokale testserver met nagemaakte feeds en artikels (geen echte inhoud).
const http = require('http');
const PORT = 4010, B = `http://127.0.0.1:${PORT}`;
const H = 3600e3, now = Date.now();
const S = [
  ['strike', 'Treinstaking legt treinverkeer in heel het land plat', 'binnenland', 'De vakbonden leggen het werk neer bij de NMBS. Reizigers moeten de hele dag rekening houden met zware hinder.', [['vrt', .5], ['hln', .7], ['nb', 1.1], ['dm', 1.6]]],
  ['tram', 'Gent krijgt nieuwe tramlijn naar Zwijnaarde', 'binnenland', 'De Lijn en de stad Gent trekken extra geld uit voor een snelle verbinding met de campus.', [['nb', 1.2], ['hln', 2.1]]],
  ['duivels', 'Rode Duivels winnen overtuigend en plaatsen zich voor het WK', 'sport', 'Na een sterke tweede helft is de kwalificatie binnen. De bondscoach is tevreden over de ploeg.', [['hln', 2.5], ['vrt', 2.7], ['ds', 3.0]]],
  ['begroting', 'Regering bereikt akkoord over begroting na lange nacht', 'politiek', 'Na urenlang overleg in de Wetstraat ligt er een akkoord. De premier spreekt van een evenwichtige begroting.', [['ds', 3.4], ['dm', 3.6], ['vrt', 3.9]]],
  ['brand', 'Zware brand in appartementsgebouw in Mechelen, bewoners geëvacueerd', 'binnenland', 'De brandweer was urenlang in de weer. Twintig bewoners werden opgevangen in een sporthal.', [['gva', 1.9], ['hln', 2.2]]],
  ['banen', 'Fabrikant schrapt 400 banen in Aalst', 'economie', 'De vakbonden zijn geschokt. Het bedrijf wijst op dalende orders en hoge energieprijzen.', [['dm', 4.1], ['hln', 4.5]]],
  ['kerst', 'Kerstmarkt in Hasselt opent met record aan kraampjes', 'lifestyle', 'Meer dan honderd chalets en een nieuwe schaatsbaan op de Grote Markt.', [['nb', 5]]],
  ['ai', 'Onderzoekers van KU Leuven bouwen AI die dijkbreuken voorspelt', 'wetenschap', 'Het model leert uit satellietbeelden en sensoren in de dijken langs de Schelde.', [['ds', 6]]],
  ['festival', 'Eerste namen bekend voor zomerfestival in Kortrijk', 'cultuur', 'De organisatie belooft een gevarieerde affiche met veel Belgisch talent.', [['vrt', 7]]],
  ['oekr', 'Nieuwe gesprekken over staakt-het-vuren in Oekraïne', 'buitenland', 'Diplomaten komen deze week opnieuw samen. De verwachtingen zijn voorzichtig.', [['vrt', 1.4], ['ds', 1.8]]],
  ['vtm', 'Populaire presentator stopt na twintig jaar bij VTM', 'media', 'Hij wil meer tijd voor zijn gezin en nieuwe projecten.', [['hln', 3.2]]],
  ['antw', 'Antwerpse haven verwerkt minder containers dan vorig jaar', 'economie', 'De haven wijst op de zwakke wereldhandel.', [['gva', 8], ['ds', 8.5]]],
];
const color = { strike: '#3b6ea5', tram: '#6aa36f', duivels: '#c8102e', begroting: '#7b5ea7', brand: '#d9822b', banen: '#555', kerst: '#2e7d5b', ai: '#2a9d8f', festival: '#e76f51', oekr: '#264653', vtm: '#b5838d', antw: '#3d405b' };
const variants = { hln: t => t, vrt: t => t, nb: t => t.replace(/^(\w+)/, '$1'), dm: t => t + ': wat betekent dit?', ds: t => t, gva: t => t };
function feedFor(src) {
  const items = S.flatMap(([slug, title, cat, desc, srcs]) => srcs.filter(([s]) => s === src).map(([, age]) => ({ slug, title: variants[src](title), cat, desc, age })));
  if (src === 'ds') return `<?xml version="1.0" encoding="utf-8"?><feed xmlns="http://www.w3.org/2005/Atom"><title>DS</title>${items.map(i => `<entry><title>${i.title}</title><link rel="alternate" href="${B}/${src}/${i.cat}/${i.slug}"/><published>${new Date(now - i.age * H).toISOString()}</published><summary type="html">&lt;p&gt;${i.desc}&lt;/p&gt;</summary><category term="${i.cat}"/></entry>`).join('')}</feed>`;
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/"><channel><title>${src}</title>${items.map(i => `<item><title><![CDATA[${i.title}]]></title><link>${B}/${src}/${i.cat}/${i.slug}</link><description><![CDATA[<p>${i.desc}</p>]]></description><pubDate>${new Date(now - i.age * H).toUTCString()}</pubDate>${src !== 'nb' || i.slug !== 'kerst' ? `<media:content url="${B}/img/${i.slug}.svg" medium="image"/>` : ''}<category>${i.cat}</category></item>`).join('')}</channel></rss>`;
}
const lorem = ['Volgens betrokkenen kwam de beslissing niet onverwacht. Al weken werd achter de schermen overlegd, en de signalen wezen steeds duidelijker in dezelfde richting.', 'Ter plaatse reageren mensen verdeeld. Sommigen tonen begrip, anderen vinden dat er te weinig rekening gehouden wordt met wie er dagelijks mee te maken krijgt.', 'Experts wijzen erop dat de gevolgen pas op langere termijn echt duidelijk zullen worden. Ze pleiten voor een grondige evaluatie binnen enkele maanden.', 'De komende dagen volgen nog gesprekken. Een nieuw overleg staat gepland voor het einde van de week, waarna meer duidelijkheid verwacht wordt.'];
http.createServer((req, res) => {
  const u = new URL(req.url, B);
  const [, a, b, c] = u.pathname.split('/');
  if (a === 'feed') { res.writeHead(200, { 'Content-Type': 'application/rss+xml; charset=utf-8' }); return res.end(feedFor(b)); }
  if (a === 'img') { const k = b.replace('.svg', ''); res.writeHead(200, { 'Content-Type': 'image/svg+xml' }); return res.end(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color[k] || '#888'}"/><stop offset="1" stop-color="#111"/></linearGradient></defs><rect width="800" height="500" fill="url(#g)"/><circle cx="600" cy="140" r="90" fill="#fff" opacity=".12"/><rect x="60" y="330" width="420" height="22" rx="11" fill="#fff" opacity=".18"/></svg>`); }
  const story = S.find(s => s[0] === c);
  if (!story) { res.writeHead(404); return res.end(); }
  const paywalled = a === 'ds' || a === 'gva' || (a === 'nb' && c === 'strike');
  const ld = a === 'ds' ? `<script type="application/ld+json">{"@type":"NewsArticle","isAccessibleForFree":false,"author":{"name":"Redactie"}}</script>` : `<script type="application/ld+json">{"@context":"https://schema.org","@type":"NewsArticle","author":[{"name":"An Peeters"}],"datePublished":"${new Date(now - 3 * H).toISOString()}"}</script>`;
  const paras = paywalled ? `<p>${story[3]}</p><p>Word abonnee en lees verder met onbeperkte toegang tot alle plus-artikels.</p>` : [story[3], ...lorem, ...lorem.slice(0, 2)].map(p => `<p>${p}</p>`).join('') + '<h2>Wat nu?</h2><p>' + lorem[3] + '</p>';
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`<!doctype html><html><head><title>${story[1]}</title><meta property="og:title" content="${story[1]}"><meta property="og:image" content="${B}/img/${c}.svg"><meta property="og:description" content="${story[3]}">${ld}</head><body><nav><p>Menu menu menu menu menu menu menu menu menu menu menu</p></nav><article><h1>${story[1]}</h1>${paras}<p>Lees ook: iets anders</p></article><footer><p>© Alle rechten voorbehouden aan de uitgever van deze testpagina</p></footer></body></html>`);
}).listen(PORT, () => console.log('fixtures op', PORT));
