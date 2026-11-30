/* Gazet — webprototype */
(() => {
  const $ = s => document.querySelector(s);
  const view = $('#view');
  const reader = $('#reader');
  const readerScroll = $('#readerScroll');
  const wide = () => matchMedia('(min-width: 900px) and (max-width: 1279px)').matches; // Duo open / iPad: lijst + reader naast elkaar
  const desktop = () => matchMedia('(min-width: 1280px)').matches;
  const readable = a => src(a.source).reader !== false;

  // ---------- voorkeuren ----------
  const DEFAULT = { freeOnly: false, sources: null, interests: ['binnenland', 'politiek', 'buitenland', 'sport'], province: '', place: '', size: 19, onboarded: false };
  let prefs = { ...DEFAULT };
  try { prefs = { ...DEFAULT, ...JSON.parse(localStorage.getItem('gazet.prefs') || '{}') }; } catch {}
  const save = () => { try { localStorage.setItem('gazet.prefs', JSON.stringify(prefs)); } catch {} };

  let feed = null;
  let tab = 'vandaag';
  let rubriek = null;
  let current = null; // { clusterId, articleId }

  // ---------- helpers ----------
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = u => /^https?:\/\//i.test(u || '') ? esc(u) : '';
  const src = id => feed?.sources.find(s => s.id === id) || { name: id, short: id };
  const catName = id => feed?.categories.find(c => c.id === id)?.name || '';
  const enabled = id => !prefs.sources || prefs.sources.includes(id);

  function rel(t) {
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return 'nu';
    if (m < 60) return `${m} min`;
    const h = Math.round(m / 60);
    if (h < 24) return `${h} u`;
    if (h < 48) return 'gisteren';
    return new Date(t).toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' });
  }
  const clock = t => new Date(t).toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit' });

  $('#dateline').textContent = new Date().toLocaleDateString('nl-BE', { weekday: 'long', day: 'numeric', month: 'long' });

  function visible(c) {
    const items = c.items.map(id => feed.articles[id]).filter(a => a && enabled(a.source) && !(prefs.freeOnly && a.paywalled === true));
    if (!items.length) return null;
    const lead = items.find(i => i.id === c.lead) || items.find(i => i.image) || items[0];
    const sources = [...new Set(items.map(i => i.source))];
    return { ...c, items, lead, sources };
  }
  const allVisible = () => feed.clusters.map(visible).filter(Boolean);

  function badges(c) {
    const shown = c.sources.slice(0, 2).map(s => `<span class="badge">${esc(src(s).short)}</span>`).join('');
    const more = c.sources.length > 2 ? `<span class="badge more">+${c.sources.length - 2}</span>` : '';
    return `<span class="badges">${shown}${more}</span>`;
  }
  const metaLine = c => `<div class="meta">${c.lead.paywalled && !prefs.freeOnly ? '<span class="badge plus">PLUS</span>' : ''}${badges(c)}${c.items.some(readable) ? '' : '<span class="ext" title="Opent bij de krant">↗</span>'}<span>·</span><span>${rel(c.date)}</span>${c.sources.length > 1 ? `<span>·</span><span>${c.sources.length} kranten</span>` : ''}</div>`;

  const hero = c => `
    <button class="hero" data-open="${c.id}">
      ${c.lead.image ? `<div class="img"><img src="${safeUrl(c.lead.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></div>` : ''}
      <span class="kicker">${esc(catName(c.category))}</span>
      <h3>${esc(c.lead.title)}</h3>
      ${c.lead.description ? `<p>${esc(c.lead.description)}</p>` : ''}
      ${metaLine(c)}
    </button>`;

  const row = c => `
    <button class="row ${current?.clusterId === c.id ? 'active' : ''}" data-open="${c.id}">
      <div>
        <span class="kicker">${esc(catName(c.category))}</span>
        <h3>${esc(c.lead.title)}</h3>
        ${metaLine(c)}
      </div>
      ${c.lead.image ? `<div class="thumb"><img src="${safeUrl(c.lead.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></div>` : ''}
    </button>`;

  const compact = c => `
    <button class="row compact" data-open="${c.id}">
      <span class="time">${clock(c.date)}</span>
      <div><h3>${esc(c.lead.title)}</h3>${metaLine(c)}</div>
    </button>`;

  const section = (title, html, action) => `
    <div class="section-title"><h2>${esc(title)}</h2>${action || ''}</div>${html}`;

  const inRegion = (c, province, place) => c.items.some(a => place ? a.places.includes(place) : a.provinces.includes(province));

  // ---------- views ----------
  function renderVandaag() {
    const all = allVisible();
    if (!all.length) return emptyState();
    const boosted = [...all].sort((a, b) => (b.score + (prefs.interests.includes(b.category) ? 1.5 : 0)) - (a.score + (prefs.interests.includes(a.category) ? 1.5 : 0)));
    const used = new Set();
    const take = (list, n) => list.filter(c => !used.has(c.id)).slice(0, n).map(c => (used.add(c.id), c));

    const heroC = boosted.slice(0, 4).find(c => c.lead.image) || boosted[0];
    used.add(heroC.id);
    let html = `<div class="chips filter-chips"><button class="chip ${prefs.freeOnly ? 'on' : ''}" data-free-toggle>${prefs.freeOnly ? '✓ ' : ''}Alleen gratis</button></div>`;
    html += section('Topverhalen', `<div class="top">${hero(heroC)}<div class="top-side">${take(boosted, 4).map(row).join('')}</div></div>`);
    html += section('Meer verhalen', `<div class="grid">${take(boosted, 6).map(row).join('')}</div>`);

    if (prefs.province) {
      const label = prefs.place || prefs.province;
      const reg = take(all.filter(c => inRegion(c, prefs.province, prefs.place)).sort((a, b) => b.date - a.date), 3);
      if (reg.length) html += section(`In ${label}`, `<div class="grid">${reg.map(row).join('')}</div>`, `<button data-tab-go="regio">Alles</button>`);
    }
    for (const cat of prefs.interests) {
      const list = take(boosted.filter(c => c.category === cat), desktop() ? 4 : 3);
      if (list.length) html += section(catName(cat), `<div class="grid">${list.map(row).join('')}</div>`, `<button data-rubriek="${esc(cat)}">Meer</button>`);
    }
    const latest = take([...all].sort((a, b) => b.date - a.date), 12);
    if (latest.length) html += section('Net binnen', `<div class="latest">${latest.map(compact).join('')}</div>`);
    view.innerHTML = html;
  }

  function renderRegio() {
    if (!prefs.province) {
      view.innerHTML = `
        <h2 class="view-title">Regio</h2>
        <p class="view-sub">Nieuws uit je buurt, uit alle kranten samen.</p>
        ${placePicker()}`;
      return;
    }
    const all = allVisible();
    const list = all.filter(c => inRegion(c, prefs.province, prefs.place)).sort((a, b) => b.date - a.date);
    const chips = [
      prefs.place ? `<button class="chip on" data-scope="place">${esc(prefs.place)}</button><button class="chip" data-scope="province">${esc(prefs.province)}</button>`
                  : `<button class="chip on">${esc(prefs.province)}</button>`,
      `<button class="chip" data-change-region>Wijzig</button>`,
    ].join('');
    view.innerHTML = `
      <h2 class="view-title">${esc(prefs.place || prefs.province)}</h2>
      <p class="view-sub">${list.length} verhalen uit ${new Set(list.flatMap(c => c.sources)).size || 0} kranten</p>
      <div class="chips">${chips}</div>
      ${list.length ? `<div class="grid">${list.map(row).join('')}</div>` : `<div class="empty"><strong>Nog stil hier</strong>Er is vandaag nog geen nieuws over ${esc(prefs.place || prefs.province)}.${prefs.place ? `<br><button class="btn ghost" data-scope="province">Toon heel ${esc(prefs.province)}</button>` : ''}</div>`}`;
  }

  function placePicker() {
    const provinces = Object.keys(feed.regions);
    return `
      <div class="label">Provincie</div>
      <div class="chip-grid">${provinces.map(p => `<button class="chip ${prefs.province === p ? 'on' : ''}" data-province="${esc(p)}">${esc(p)}</button>`).join('')}</div>
      <div class="label">Of zoek je gemeente</div>
      <input type="search" id="placeSearch" placeholder="Bv. Gent, Mechelen, Hasselt…" autocomplete="off" value="${esc(prefs.place)}">
      <div class="place-results chip-grid" id="placeResults"></div>`;
  }

  function bindPlaceSearch(onPick) {
    const input = $('#placeSearch');
    if (!input) return;
    const out = $('#placeResults');
    const all = Object.entries(feed.regions).flatMap(([p, places]) => places.map(pl => ({ p, pl })));
    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      out.innerHTML = !q ? '' : all.filter(x => x.pl.toLowerCase().startsWith(q)).slice(0, 8)
        .map(x => `<button class="chip" data-place="${esc(x.pl)}" data-in="${esc(x.p)}">${esc(x.pl)}</button>`).join('') || `<span class="note">Geen gemeente gevonden.</span>`;
    });
    out.addEventListener('click', e => {
      const b = e.target.closest('[data-place]');
      if (!b) return;
      prefs.place = b.dataset.place; prefs.province = b.dataset.in; save(); onPick();
    });
  }

  function renderRubrieken() {
    const all = allVisible();
    if (!rubriek) rubriek = prefs.interests[0] || feed.categories[0].id;
    const list = all.filter(c => c.category === rubriek).sort((a, b) => b.score - a.score);
    view.innerHTML = `
      <h2 class="view-title">Rubrieken</h2>
      <div class="chips">${feed.categories.map(c => `<button class="chip ${c.id === rubriek ? 'on' : ''}" data-rubriek-pick="${esc(c.id)}">${esc(c.name)}</button>`).join('')}</div>
      ${list.length ? (list[0].lead.image ? `<div class="top">${hero(list[0])}<div class="top-side">${list.slice(1, 5).map(row).join('')}</div></div><div class="grid">${list.slice(5).map(row).join('')}</div>` : `<div class="grid">${list.map(row).join('')}</div>`) : `<div class="empty"><strong>Niets in ${esc(catName(rubriek))}</strong>Probeer een andere rubriek of zet meer kranten aan.</div>`}`;
  }

  const sourceRows = () => feed.sources.map(s => `
    <button class="toggle-row ${enabled(s.id) ? 'on' : ''}" data-source="${esc(s.id)}">
      <div><div class="name">${esc(s.name)}</div>
      <div class="sub"><span class="dot ${s.ok ? '' : 'off'}"></span>${s.ok ? `${s.count} artikels` : 'Feed niet bereikbaar'}</div></div>
      <span class="switch"></span>
    </button>`).join('');

  const interestChips = () => feed.categories.map(c => `<button class="chip ${prefs.interests.includes(c.id) ? 'on' : ''}" data-interest="${esc(c.id)}">${esc(c.name)}</button>`).join('');

  function renderKranten() {
    view.innerHTML = `
      <h2 class="view-title">Kranten</h2>
      <p class="view-sub">Kies wat je leest. Gazet bundelt de rest.</p>
      <div class="group"><button class="toggle-row ${prefs.freeOnly ? 'on' : ''}" data-free-toggle>
        <div><div class="name">Alleen gratis artikels</div><div class="sub">Verbergt plus-artikels. De Morgen en De Tijd tellen volledig als plus.</div></div>
        <span class="switch"></span></button></div>
      <div class="label">Jouw kranten</div>
      <div class="group">${sourceRows()}</div>
      <div class="label">Interesses</div>
      <div class="chip-grid">${interestChips()}</div>
      <div class="label">Regio</div>
      <div class="group"><button class="toggle-row" data-change-region>
        <div><div class="name">${esc(prefs.place || prefs.province || 'Nog geen regio')}</div><div class="sub">${prefs.place ? esc(prefs.province) : 'Tik om te kiezen'}</div></div>
        <svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div>
      <p class="note">Gazet toont titels en intro's uit de RSS-feeds van de kranten en linkt altijd naar het originele artikel. Plus-artikels lees je bij de krant zelf.<br>Bijgewerkt ${feed.updated ? rel(feed.updated) : '–'} geleden.</p>`;
  }

  function renderBewaard() {
    view.innerHTML = `
      <h2 class="view-title">Bewaard</h2>
      <p class="view-sub">${saved.length ? `${saved.length} ${saved.length === 1 ? 'artikel' : 'artikels'} om later te lezen. Ook offline.` : 'Artikels die je bewaart, lees je hier later, ook zonder internet.'}</p>
      ${saved.length ? '<div class="grid">' + saved.map(s => {
        const a = s.article;
        return `<div class="row saved-row">
          <button class="saved-open" data-saved="${esc(s.id)}">
            <span class="kicker">${esc(a.categoryName || catName(a.category))}</span>
            <h3>${esc(a.title)}</h3>
            <div class="meta"><span class="badge">${esc(sShort(a))}</span><span>·</span><span>bewaard ${rel(s.savedAt)}${rel(s.savedAt) === 'nu' ? '' : ' geleden'}</span></div>
          </button>
          <div class="saved-side">
            ${a.image ? `<div class="thumb"><img src="${safeUrl(a.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></div>` : ''}
            <button class="unsave" data-unsave="${esc(s.id)}" aria-label="Verwijder uit bewaard">Verwijder</button>
          </div>
        </div>`;
      }).join('') + '</div>' : `<div class="empty"><svg viewBox="0 0 24 24" style="width:34px;height:34px;color:var(--muted)"><path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z"/></svg><strong>Nog niets bewaard</strong>Tik in een artikel op het bladwijzer-icoon.</div>`}`;
  }

  function emptyState(msg) {
    view.innerHTML = `<div class="empty"><strong>${msg ? 'Even geduld' : 'Geen nieuws'}</strong>${esc(msg || 'Zet minstens één krant aan bij Kranten.')}<br><button class="btn ghost" data-tab-go="${msg ? 'vandaag' : 'kranten'}">${msg ? 'Opnieuw proberen' : 'Naar Kranten'}</button></div>`;
  }

  function skeleton() {
    view.innerHTML = `<div style="margin-top:22px"><div class="sk" style="aspect-ratio:16/10;border-radius:16px"></div>
      <div class="sk" style="height:26px;margin:16px 0 8px;width:90%"></div><div class="sk" style="height:26px;width:70%"></div>
      ${'<div class="sk" style="height:70px;margin-top:22px"></div>'.repeat(4)}</div>`;
  }

  function render() {
    if (!feed && tab !== 'bewaard') return skeleton();
    document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    $('#sideFree').classList.toggle('on', prefs.freeOnly);
    ({ vandaag: renderVandaag, regio: renderRegio, rubrieken: renderRubrieken, bewaard: renderBewaard, kranten: renderKranten })[tab]();
    bindPlaceSearch(() => { closeSheet(); render(); });
  }

  // ---------- data ----------
  async function load(force) {
    const btn = $('#refreshBtn');
    btn.classList.add('spin');
    try {
      if (!feed) { try { const c = JSON.parse(localStorage.getItem('gazet.cache') || 'null'); if (c) { feed = c; render(); } } catch {} }
      if (!feed) skeleton();
      const r = await fetch('/api/feed' + (force ? `?t=${Date.now()}` : ''));
      if (!r.ok) throw new Error();
      feed = await r.json();
      try { localStorage.setItem('gazet.cache', JSON.stringify(feed)); } catch {}
      render();
      if (!prefs.onboarded) onboarding();
      else if (wide() && !current) { const first = view.querySelector('[data-open]'); if (first) openReader(first.dataset.open); }
    } catch {
      if (!feed) emptyState('De kranten konden niet geladen worden. De server start misschien nog op (tot een minuut).');
    } finally { btn.classList.remove('spin'); }
  }

  // ---------- bewaard ----------
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem('gazet.saved') || '[]'); } catch {}
  const persistSaved = () => { try { localStorage.setItem('gazet.saved', JSON.stringify(saved)); } catch {} };
  const isSaved = id => saved.some(s => s.id === id);
  const contentCache = new Map(); // articleId -> reader-data (om mee te bewaren, ook offline)
  function toggleSave(a) {
    if (isSaved(a.id)) saved = saved.filter(s => s.id !== a.id);
    else saved.unshift({ id: a.id, savedAt: Date.now(), article: { ...a, sourceName: src(a.source).name, sourceShort: src(a.source).short, categoryName: catName(a.category) }, content: contentCache.get(a.id) || null });
    persistSaved(); updateSaveBtn(); if (tab === 'bewaard') render();
  }
  function updateSaveBtn() {
    const on = current && isSaved(current.articleId);
    const b = $('#saveBtn');
    b.classList.toggle('on', !!on);
    b.setAttribute('aria-label', on ? 'Niet meer bewaren' : 'Bewaar voor later');
  }
  const sName = a => a.sourceName || src(a.source).name;
  const sShort = a => a.sourceShort || src(a.source).short;

  // ---------- reader ----------
  function moreRail(a) {
    if (!feed || !current?.clusterId) return '';
    const c = feed.clusters.find(x => x.id === current.clusterId);
    const vc = c && visible(c);
    const others = vc ? vc.items.filter(i => i.id !== a.id) : [];
    const more = allVisible().filter(x => x.category === a.category && x.id !== current.clusterId).slice(0, 4);
    return `<aside class="reader-more">
      ${others.length ? `<h4>Ook in andere kranten</h4>${others.map(i => `<button class="more-item" data-version="${esc(i.id)}"><span class="badge">${esc(src(i.source).short)}</span>${i.paywalled ? '<span class="badge plus">PLUS</span>' : ''}<span class="t">${esc(i.title)}</span></button>`).join('')}` : ''}
      ${more.length ? `<h4>Meer ${esc(catName(a.category).toLowerCase())}</h4>${more.map(x => `<button class="more-item" data-open="${esc(x.id)}">${x.lead.image ? `<img src="${safeUrl(x.lead.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<span class="t">${esc(x.lead.title)}</span><span class="m">${esc(src(x.lead.source).short)} · ${rel(x.date)}</span></button>`).join('')}` : ''}
    </aside>`;
  }

  function renderArticle(a, versions, d) {
    const head = `<span class="kicker">${esc(a.categoryName || catName(a.category))}</span><h1>${esc(a.title)}</h1>${versions}`;
    if (d && d.preview) {
      readerScroll.innerHTML = `<div class="reader-layout"><div class="reader-inner">${head}
        <div class="byline"><span><b>${esc(sName(a))}</b></span><span>${rel(a.date)}</span></div>
        ${a.image ? `<figure><img src="${safeUrl(a.image)}" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></figure>` : ''}
        ${a.description ? `<div class="reader-body"><p class="intro">${esc(a.description)}</p></div>` : ''}
        <div class="plus-card external">
          ${a.paywalled ? '<span class="badge">PLUS</span>' : ''}
          <p>${esc(sName(a))} toont ${a.paywalled ? 'dit plus-artikel' : 'de volledige tekst'} alleen op de eigen site.</p>
          <a class="btn accent full" href="${safeUrl(a.link)}" target="_blank" rel="noopener">Lees bij ${esc(sName(a))} ↗</a>
        </div>
      </div>${moreRail(a)}</div>`;
      return;
    }
    if (!d) {
      readerScroll.innerHTML = `<div class="reader-layout"><div class="reader-inner">${head}
        <div class="byline"><span><b>${esc(sName(a))}</b></span><span>${rel(a.date)}</span></div>
        ${a.image ? `<figure><img src="${safeUrl(a.image)}" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></figure>` : ''}
        <div class="reader-loading">${a.description ? `<p class="lede">${esc(a.description)}</p>` : ''}
          <div class="sk" style="width:96%"></div><div class="sk" style="width:88%"></div><div class="sk" style="width:92%"></div><div class="sk" style="width:60%"></div></div>
      </div>${moreRail(a)}</div>`;
      return;
    }
    if (d.failed || d.consent) { renderArticle(a, versions, { preview: true }); return; }
    const img = d.image || a.image;
    const lede = d.description && !d.blocks.some(b => b.text.startsWith(d.description.slice(0, 40))) ? d.description : '';
    const body = d.blocks.map(b => b.type === 'h2' ? `<h2>${esc(b.text)}</h2>` : b.type === 'blockquote' ? `<blockquote>${esc(b.text)}</blockquote>` : `<p>${esc(b.text)}</p>`).join('');
    readerScroll.innerHTML = `<div class="reader-layout"><div class="reader-inner">${head}
      ${lede ? `<p class="lede">${esc(lede)}</p>` : ''}
      <div class="byline"><span><b>${esc(sName(a))}</b>${d.author ? ` · ${esc(d.author)}` : ''}</span><span>${rel(d.published || a.date)}</span></div>
      ${img ? `<figure><img src="${safeUrl(img)}" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></figure>` : ''}
      <div class="reader-body ${d.paywalled ? 'fade' : ''}">${body || (a.description ? `<p>${esc(a.description)}</p>` : '')}</div>
      ${d.paywalled ? plusCard(a) : sourceLink(a)}
    </div>${moreRail(a)}</div>`;
  }

  function showReader(a, clusterId) {
    current = { clusterId, articleId: a.id };
    $('#readerSource').textContent = sName(a);
    reader.classList.add('open');
    document.body.classList.add('reading');
    reader.setAttribute('aria-hidden', 'false');
    if (!wide() && history.state?.reader !== true) history.pushState({ reader: true }, '');
    document.querySelectorAll('.row.active').forEach(r => r.classList.remove('active'));
    if (clusterId) document.querySelectorAll(`.row[data-open="${CSS.escape(clusterId)}"]`).forEach(r => r.classList.add('active'));
    readerScroll.scrollTop = 0;
    updateSaveBtn();
  }

  function loadContent(a, versions) {
    if (!readable(a)) { renderArticle(a, versions, { preview: true }); return; }
    renderArticle(a, versions, null);
    const done = d => {
      contentCache.set(a.id, d);
      const s = saved.find(x => x.id === a.id);
      if (s && !s.content) { s.content = d; persistSaved(); }
      if (current?.articleId === a.id) renderArticle(a, versions, d);
    };
    fetch('/api/article?url=' + encodeURIComponent(a.link)).then(r => r.ok ? r.json() : Promise.reject()).then(done)
      .catch(() => { if (current?.articleId === a.id) renderArticle(a, versions, { failed: true }); });
  }

  function openReader(clusterId, articleId) {
    const c = feed.clusters.find(x => x.id === clusterId);
    const vc = c && visible(c);
    if (!vc) return;
    const a = vc.items.find(i => i.id === articleId) || vc.lead;
    showReader(a, clusterId);
    const versions = vc.items.length > 1 ? `
      <p class="versions-label">Dit verhaal in ${vc.items.length} artikels</p>
      <div class="versions">${vc.items.map(i => `<button class="chip ${i.id === a.id ? 'on' : ''}" data-version="${esc(i.id)}">${esc(src(i.source).short)}${i.paywalled ? ' <span class="plus-dot" aria-label="plus"></span>' : ''}</button>`).join('')}</div>` : '';
    const cached = contentCache.get(a.id) || saved.find(s => s.id === a.id)?.content;
    if (cached) { renderArticle(a, versions, cached); return; }
    loadContent(a, versions);
  }

  function openSaved(id) {
    const s = saved.find(x => x.id === id);
    if (!s) return;
    showReader(s.article, null);
    if (s.content) renderArticle(s.article, '', s.content);
    else loadContent(s.article, '');
  }

  const plusCard = (a, failed) => `
    <div class="plus-card">
      ${failed ? '' : '<span class="badge">PLUS</span>'}
      <p>${failed ? `Dit artikel kon niet in de reader geladen worden.` : `Dit is een artikel voor abonnees van ${esc(sName(a))}.`}</p>
      <a class="btn accent full" href="${safeUrl(a.link)}" target="_blank" rel="noopener">Lees verder bij ${esc(sName(a))}</a>
    </div>`;
  const sourceLink = a => `<div class="source-link"><a class="btn ghost full" href="${safeUrl(a.link)}" target="_blank" rel="noopener">Origineel artikel bij ${esc(sName(a))} ↗</a></div>`;

  function closeReader(fromPop) {
    reader.classList.remove('open');
    document.body.classList.remove('reading');
    reader.setAttribute('aria-hidden', 'true');
    $('#sizePop').hidden = true;
    if (!fromPop && history.state?.reader) history.back();
  }

  // ---------- onboarding ----------
  const sheet = $('#sheet');
  function closeSheet() { sheet.hidden = true; sheet.innerHTML = ''; }
  function onboarding(step = 0) {
    const steps = [
      { t: 'Welkom bij Gazet', s: 'Alle Belgische kranten in één rustige reader. Welke kranten wil je volgen?', body: () => `<div class="group">${sourceRows()}</div>` },
      { t: 'Waar ben je in geïnteresseerd?', s: 'Deze rubrieken krijgen een eigen plek op Vandaag.', body: () => `<div class="chip-grid">${interestChips()}</div>` },
      { t: 'Jouw regio', s: 'Lokaal nieuws, gebundeld uit alle kranten samen.', body: placePicker },
    ];
    const st = steps[step];
    sheet.hidden = false;
    sheet.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">
      <div class="steps">${steps.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>
      <p class="wordmark small">Gazet<span>.</span></p>
      <h2>${esc(st.t)}</h2><p class="view-sub">${esc(st.s)}</p>
      <div id="sheetBody">${st.body()}</div>
      <div class="actions">
        ${step > 0 ? `<button class="btn ghost" data-step="${step - 1}">Terug</button>` : ''}
        <button class="btn accent" data-step="${step + 1}">${step === steps.length - 1 ? (prefs.province ? 'Klaar' : 'Overslaan') : 'Verder'}</button>
      </div></div>`;
    bindPlaceSearch(() => onboarding(step));
    sheet.dataset.step = step;
  }

  // ---------- events ----------
  document.addEventListener('click', e => {
    const t = e.target.closest('button, a');
    if (!t) return;
    const d = t.dataset;
    if (d.tab) { tab = d.tab; window.scrollTo(0, 0); $('#listPane').scrollTop = 0; render(); return; }
    if (d.tabGo) { tab = d.tabGo; if (!feed) load(true); render(); return; }
    if (d.open) { openReader(d.open); return; }
    if (d.saved) { openSaved(d.saved); return; }
    if (d.unsave) { saved = saved.filter(s => s.id !== d.unsave); persistSaved(); updateSaveBtn(); render(); return; }
    if ('freeToggle' in d) { prefs.freeOnly = !prefs.freeOnly; save(); render(); return; }
    if (d.version && current) { openReader(current.clusterId, d.version); return; }
    if (d.rubriek) { rubriek = d.rubriek; tab = 'rubrieken'; render(); return; }
    if (d.rubriekPick) { rubriek = d.rubriekPick; render(); return; }
    if (d.source) {
      const all = feed.sources.map(s => s.id);
      const cur = prefs.sources || all;
      prefs.sources = cur.includes(d.source) ? cur.filter(x => x !== d.source) : [...cur, d.source];
      if (prefs.sources.length === all.length) prefs.sources = null;
      save(); t.classList.toggle('on', enabled(d.source));
      if (sheet.hidden) render();
      return;
    }
    if (d.interest) {
      prefs.interests = prefs.interests.includes(d.interest) ? prefs.interests.filter(x => x !== d.interest) : [...prefs.interests, d.interest];
      save(); t.classList.toggle('on'); if (sheet.hidden) render(); return;
    }
    if (d.province) {
      prefs.province = d.province; prefs.place = ''; save();
      if (!sheet.hidden) { if (sheet.dataset.step !== undefined) { onboarding(+sheet.dataset.step); return; } closeSheet(); }
      render(); return;
    }
    if (d.scope) { if (d.scope === 'province') prefs.place = ''; save(); render(); return; }
    if ('changeRegion' in d) {
      sheet.hidden = false; delete sheet.dataset.step;
      sheet.innerHTML = `<div class="sheet"><h2>Jouw regio</h2><p class="view-sub">Kies een provincie of zoek je gemeente.</p>${placePicker()}
        <div class="actions"><button class="btn ghost" data-clear-region>Geen regio</button><button class="btn accent" data-close-sheet>Klaar</button></div></div>`;
      bindPlaceSearch(() => { closeSheet(); render(); });
      return;
    }
    if ('clearRegion' in d) { prefs.province = ''; prefs.place = ''; save(); closeSheet(); render(); return; }
    if ('closeSheet' in d) { closeSheet(); render(); return; }
    if (d.step !== undefined) {
      const n = +d.step;
      if (n >= 3) { prefs.onboarded = true; save(); closeSheet(); render(); } else onboarding(n);
      return;
    }
  });
  sheet.addEventListener('click', e => { if (e.target === sheet && prefs.onboarded) { closeSheet(); render(); } });

  $('#readerBack').addEventListener('click', () => closeReader());
  $('#readerBackdrop').addEventListener('click', () => closeReader());
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && reader.classList.contains('open') && !wide()) closeReader(); });
  window.addEventListener('popstate', () => { if (reader.classList.contains('open') && !wide()) closeReader(true); });
  $('#refreshBtn').addEventListener('click', () => load(true));
  $('#saveBtn').addEventListener('click', () => {
    if (!current) return;
    const a = feed?.articles[current.articleId] || saved.find(s => s.id === current.articleId)?.article;
    if (a) toggleSave(a);
  });
  $('#sizeBtn').addEventListener('click', () => { $('#sizePop').hidden = !$('#sizePop').hidden; });
  $('#sizePop').addEventListener('click', e => {
    const b = e.target.closest('[data-size]'); if (!b) return;
    prefs.size = Math.max(15, Math.min(26, prefs.size + +b.dataset.size)); save(); applySize();
  });
  $('#shareBtn').addEventListener('click', async () => {
    const a = current && (feed?.articles[current.articleId] || saved.find(s => s.id === current.articleId)?.article); if (!a) return;
    try { if (navigator.share) await navigator.share({ title: a.title, url: a.link }); else await navigator.clipboard.writeText(a.link); } catch {}
  });
  const applySize = () => document.documentElement.style.setProperty('--reader-size', prefs.size + 'px');
  applySize();

  // Vegen vanaf de linkerrand sluit de reader (zoals in iOS).
  let sx = null;
  reader.addEventListener('touchstart', e => { const x = e.touches[0].clientX; sx = x < 30 ? x : null; }, { passive: true });
  reader.addEventListener('touchend', e => { if (sx !== null && e.changedTouches[0].clientX - sx > 80 && !wide()) closeReader(); sx = null; });

  document.addEventListener('visibilitychange', () => { if (!document.hidden && feed && Date.now() - feed.updated > 5 * 60e3) load(); });
  load();
})();
