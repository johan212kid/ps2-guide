/* Kanz Retro PS2 Guide
   The Claude page "PS2 Series Price Guide" as an app that works without internet.
   Prices come from data/prices.json, a copy of that page's data. The app never looks for prices by itself:
   it shows the copy saved on this device, and only the Refresh button asks for a newer copy. */
{
  const DATA_URL = 'data/prices.json';
  const DATA_CACHE = 'ps2-data-v1';
  const STORE_KEY = 'kanz-ps2-guide';
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const $ = id => document.getElementById(id);

  let DATA = null;
  const state = { region: 'pal', q: '', open: {} };
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
    if (s.region === 'pal' || s.region === 'ntsc') state.region = s.region;
    if (s.open && typeof s.open === 'object') state.open = s.open;
  } catch (e) { /* storage blocked: start with the defaults */ }
  const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify({ region: state.region, open: state.open })); } catch (e) { /* ignore */ } };

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toSar = (usd, rate) => usd == null ? null : Math.max(5, Math.round(usd * rate / 5) * 5);
  const usdOf = (g, region) => region === 'ntsc' ? g.ntscCib : g.palCib;
  const priceOf = g => toSar(usdOf(g, state.region), DATA.usdToSar || 3.75);
  // Each region shows its own title; the other region's title goes in the note line, as on the original page.
  const nameIn = (g, region) => (g.names && g.names[region]) || g.name;
  const noteOf = g => {
    const other = state.region === 'ntsc' ? 'pal' : 'ntsc', a = nameIn(g, other);
    return [a !== nameIn(g, state.region) ? `${other === 'pal' ? 'PAL' : 'US'} title: ${a}.` : '', g.note].filter(Boolean).join(' ');
  };
  const fmtDate = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}` : 'unknown date'; };

  // Same PriceCharting link as the original page: the game's page for the region shown, or the other region if it has no price there.
  const slug = t => t.toLowerCase().replace(/[\[\]:!,.]/g, '').trim().replace(/\s+/g, '-');
  function pcLink(g) {
    const t = g.pcTitle; if (!t) return null;
    const region = usdOf(g, state.region) != null ? state.region : (state.region === 'pal' ? 'ntsc' : 'pal');
    const title = region === 'ntsc' ? t.ntsc : t.pal;
    if (!title) return null;
    return `https://www.pricecharting.com/game/${region === 'pal' ? 'pal-playstation-2' : 'playstation-2'}/${encodeURI(slug(title)).replace(/'/g, '%27')}`;
  }
  const ext = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 3H3v10h10v-3M9 3h4v4M13 3L7 9"/></svg>';
  const chev = '<svg class="chev" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 8l5 5 5-5"/></svg>';

  // One series card, ranked from most to least expensive. "Priciest" and "Cheapest" skip special editions,
  // and the bars are scaled to the priciest standard entry, as on the original page.
  function card(s, games, forceOpen) {
    const rows = games.map(g => ({ g, p: priceOf(g) }));
    const priced = rows.filter(r => r.p != null).sort((a, b) => b.p - a.p);
    const all = priced.concat(rows.filter(r => r.p == null));
    const normal = priced.filter(r => !r.g.special);
    const max = normal.length ? normal[0].p : (priced.length ? priced[0].p : 1);
    const topP = normal.length ? normal[0].p : null;
    const lowP = normal.length > 1 ? normal[normal.length - 1].p : null;
    const open = forceOpen || !!state.open[s.id];
    const rr = normal.length ? normal : priced;
    const range = rr.length ? `<b>${rr[rr.length - 1].p}–${rr[0].p}</b>SAR` : '';
    let h = `<div class="card ${open ? 'open' : ''}">
    <button class="card-head" data-id="${esc(s.id)}" aria-expanded="${open}">
      <div><h2>${esc(s.name)}</h2><div class="sub">${games.length} ${games.length === 1 ? 'entry' : 'entries'}</div></div>
      <div class="range">${range}</div>${chev}
    </button>`;
    if (open) {
      h += '<div class="panel">';
      all.forEach((r, i) => {
        const g = r.g;
        const isTop = !g.special && r.p != null && r.p === topP;
        const isLow = !g.special && r.p != null && r.p === lowP && lowP !== topP;
        const old = r.p != null && g.stale && g.stale[state.region];
        const tags = (isTop ? '<span class="tag hi">Priciest</span>' : '') + (isLow ? '<span class="tag lo">Cheapest</span>' : '') +
          (g.special ? '<span class="tag sp">Special edition</span>' : '') + (old ? '<span class="tag old">Old price</span>' : '');
        const price = r.p == null ? '<span class="na">No price data</span>' : `<strong>${r.p}</strong><span>SAR</span>`;
        const u = pcLink(g);
        const shown = nameIn(g, state.region), note = noteOf(g);
        const title = u ? `<a class="gname" href="${esc(u)}" target="_blank" rel="noopener">${esc(shown)}</a>` : `<b>${esc(shown)}</b>`;
        h += `<div class="row ${isTop ? 'top' : ''} ${isLow ? 'bottom' : ''}">
        <div class="rank">${r.p == null ? '–' : i + 1}</div>
        <div class="name">${title}<div class="meta"><span>${esc(g.year)}</span>${tags}${u ? `<a class="pc" href="${esc(u)}" target="_blank" rel="noopener">PriceCharting ${ext}</a>` : ''}</div></div>
        <div class="price">${price}</div>
        ${r.p != null ? `<div class="bar"><i style="width:${Math.min(100, Math.max(4, Math.round(r.p / max * 100)))}%"></i></div>` : ''}
        ${note ? `<div class="note">${esc(note)}</div>` : ''}
      </div>`;
      });
      h += '</div>';
    }
    return h + '</div>';
  }

  function render() {
    document.querySelectorAll('[data-region]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.region === state.region)));
    if (!DATA) return;
    const q = state.q.trim().toLowerCase();
    let html = '';
    [...DATA.series].sort((a, b) => a.name.localeCompare(b.name)).forEach(s => {
      if (!q) { html += card(s, s.games, false); return; }
      const hit = s.name.toLowerCase().includes(q) ? s.games : s.games.filter(g => `${g.name} ${nameIn(g, 'ntsc')} ${nameIn(g, 'pal')}`.toLowerCase().includes(q));
      if (hit.length) html += card(s, hit, true);
    });
    $('out').innerHTML = html || '<div class="empty">No games match that name.</div>';
    save();
  }

  function paintMeta() {
    if (DATA.intro) $('intro').textContent = DATA.intro;
    $('updated').innerHTML = `Prices updated: <b>${esc(fmtDate(DATA.lastUpdated))}</b>`;
    $('foot').innerHTML = (DATA.footer || []).map(t => `<div>${esc(t)}</div>`).join('');
  }

  async function load() {
    try {
      const res = await fetch(DATA_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      DATA = await res.json();
      paintMeta();
      render();
    } catch (e) {
      $('updated').textContent = 'No prices saved yet';
      $('out').innerHTML = '<div class="empty">The prices could not be loaded. Connect to the internet once and open the app again.</div>';
    }
  }

  // ---------- Refresh: download the latest copy, save it on the device, show what changed ----------
  function diff(a, b) {
    const out = { pal: [], ntsc: [], added: [], removed: [] };
    if (!a) return out;
    const byName = d => { const m = new Map(); d.series.forEach(s => s.games.forEach(g => { if (!m.has(g.name)) m.set(g.name, g); })); return m; };
    const ma = byName(a), mb = byName(b);
    const ra = a.usdToSar || 3.75, rb = b.usdToSar || 3.75;
    for (const [name, gb] of mb) {
      const ga = ma.get(name);
      if (!ga) { out.added.push(name); continue; }
      for (const reg of ['pal', 'ntsc']) {
        const from = toSar(usdOf(ga, reg), ra), to = toSar(usdOf(gb, reg), rb);
        if (from !== to) out[reg].push({ name, from, to });
      }
    }
    for (const name of ma.keys()) if (!mb.has(name)) out.removed.push(name);
    return out;
  }

  function changeList(title, arr) {
    if (!arr.length) return '';
    arr.sort((x, y) => Math.abs((y.to || 0) - (y.from || 0)) - Math.abs((x.to || 0) - (x.from || 0)));
    return `<h4>${title}</h4>` + arr.map(c => {
      const cls = c.from == null || c.to == null ? '' : (c.to > c.from ? 'up' : 'down');
      const was = c.from == null ? 'no price' : c.from;
      const now = c.to == null ? 'no price' : `${c.to} SAR`;
      return `<div class="chg"><span class="g">${esc(c.name)}</span><span class="v"><span class="was">${esc(was)}</span><span class="${cls}">${esc(now)}</span></span></div>`;
    }).join('');
  }

  function showChanges(c) {
    const n = c.pal.length + c.ntsc.length;
    const when = esc(fmtDate(DATA.lastUpdated));
    if (!n && !c.added.length && !c.removed.length) {
      openSheet('Prices are up to date', `<p>Nothing changed. These are the latest prices, updated ${when}.</p>`);
      return;
    }
    let h = `<p>Prices updated ${when}.${n ? ` ${n} price${n === 1 ? '' : 's'} changed.` : ''}</p>`;
    h += changeList('PAL (UK)', c.pal) + changeList('NTSC (US)', c.ntsc);
    if (c.added.length) h += '<h4>New in the guide</h4>' + c.added.map(x => `<div class="chg"><span class="g">${esc(x)}</span><span class="v"></span></div>`).join('');
    if (c.removed.length) h += '<h4>Taken out of the guide</h4>' + c.removed.map(x => `<div class="chg"><span class="g">${esc(x)}</span><span class="v"></span></div>`).join('');
    openSheet(n ? 'New prices' : 'Guide updated', h);
  }

  const refreshBtn = $('refresh');
  async function refresh() {
    if (refreshBtn.disabled) return;
    refreshBtn.disabled = true;
    refreshBtn.classList.add('busy');
    refreshBtn.querySelector('span').textContent = 'Checking…';
    try {
      const res = await fetch(`${DATA_URL}?fresh=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      const next = JSON.parse(text);
      if (!next || !Array.isArray(next.series) || !next.series.length) throw new Error('bad data');
      const changes = diff(DATA, next);
      if ('caches' in window) {
        try {
          const cache = await caches.open(DATA_CACHE);
          await cache.put(new URL(DATA_URL, location.href).href, new Response(text, { headers: { 'Content-Type': 'application/json' } }));
        } catch (e) { /* the prices still show; they just are not saved for offline use */ }
      }
      DATA = next;
      paintMeta();
      render();
      showChanges(changes);
    } catch (e) {
      const when = DATA ? ` (updated ${esc(fmtDate(DATA.lastUpdated))})` : '';
      if (!navigator.onLine) openSheet('No internet', `<p>You are offline, so the app shows the prices saved on this device${when}.</p><p>Connect to the internet and press Refresh prices again.</p>`);
      else openSheet('Could not refresh', `<p>The latest prices could not be downloaded. The saved prices${when} are still shown.</p><p>Try again in a moment.</p>`);
    } finally {
      refreshBtn.disabled = false;
      refreshBtn.classList.remove('busy');
      refreshBtn.querySelector('span').textContent = 'Refresh prices';
    }
  }
  refreshBtn.addEventListener('click', refresh);

  // ---------- Sheet ----------
  let lastFocus = null;
  function openSheet(title, html) {
    lastFocus = document.activeElement;
    $('sheet-title').textContent = title;
    $('sheet-body').innerHTML = html;
    $('sheet').hidden = false;
    $('sheet-close').focus();
  }
  function closeSheet() {
    $('sheet').hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  $('sheet-close').addEventListener('click', closeSheet);
  $('sheet').addEventListener('click', e => { if (e.target === $('sheet')) closeSheet(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('sheet').hidden) closeSheet(); });

  // ---------- Region, cards, search ----------
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.region) state.region = b.dataset.region;
    else if (b.dataset.id) {
      if (state.q) return;
      if (state.open[b.dataset.id]) delete state.open[b.dataset.id]; else state.open[b.dataset.id] = true;
    } else return;
    render();
  });
  $('q').addEventListener('input', e => { state.q = e.target.value; render(); });

  // ---------- Offline badge ----------
  const net = () => { $('offline').hidden = navigator.onLine; };
  addEventListener('online', net);
  addEventListener('offline', net);
  net();

  // ---------- Install ----------
  const installBtn = $('install');
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let deferred = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; if (!standalone()) installBtn.hidden = false; });
  addEventListener('appinstalled', () => { deferred = null; installBtn.hidden = true; });
  if (isIOS && !standalone()) installBtn.hidden = false;
  installBtn.addEventListener('click', async () => {
    if (deferred) {
      deferred.prompt();
      try { await deferred.userChoice; } catch (e) { /* ignore */ }
      deferred = null;
      installBtn.hidden = true;
    } else if (isIOS) {
      openSheet('Add it to your iPhone', '<ol class="steps"><li>Open this page in <b>Safari</b>.</li><li>Tap the <b>Share</b> button (the square with an arrow).</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol><p>The guide then opens from its own icon and works without internet.</p>');
    }
  });

  // ---------- Offline support ----------
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* the app still works online */ }); });
  }

  render();
  load();
}
