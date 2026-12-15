/* Service worker: keeps the app and the last downloaded prices on the device so the guide opens without internet.
   - App files: served from the device. Change SHELL_CACHE (v1 -> v2 ...) whenever an app file changes.
   - Prices: the copy saved on the device. The app never fetches prices by itself; only the Refresh button
     asks for a new copy (data/prices.json?fresh=...), which goes straight to the network.
   - Fonts: the two Google fonts are saved on the first visit. */
const SHELL_CACHE = 'ps2-shell-v2';
const DATA_CACHE = 'ps2-data-v1';
const FONT_CACHE = 'ps2-fonts-v1';
const SHELL = ['./', 'index.html', 'app.css', 'app.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'];
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700;800&family=Archivo+Black&display=swap';
const dataUrl = () => new URL('data/prices.json', self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const shell = await caches.open(SHELL_CACHE);
    await shell.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })));
    // Save the prices once. A copy that is already on the device is kept: only Refresh replaces it.
    const data = await caches.open(DATA_CACHE);
    if (!(await data.match(dataUrl()))) {
      const res = await fetch(dataUrl(), { cache: 'reload' });
      if (res.ok) await data.put(dataUrl(), res);
    }
    try { await saveFonts(); } catch (e) { /* the app falls back to system fonts */ }
    await self.skipWaiting();
  })());
});

async function saveFonts() {
  const cache = await caches.open(FONT_CACHE);
  if (await cache.match(FONT_CSS, { ignoreVary: true })) return;
  const res = await fetch(FONT_CSS, { mode: 'cors' });
  if (!res.ok) return;
  const css = await res.clone().text();
  await cache.put(FONT_CSS, res);
  const urls = [...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map(m => m[1]);
  await Promise.all(urls.map(async u => {
    try { const r = await fetch(u, { mode: 'cors' }); if (r.ok) await cache.put(u, r); } catch (e) { /* skip this one */ }
  }));
}

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keep = [SHELL_CACHE, DATA_CACHE, FONT_CACHE];
    for (const key of await caches.keys()) if (!keep.includes(key)) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith((async () => {
      const cache = await caches.open(FONT_CACHE);
      const hit = await cache.match(req, { ignoreVary: true });
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
        return res;
      } catch (e) { return Response.error(); }
    })());
    return;
  }

  if (url.origin !== self.location.origin) return;

  if (url.pathname.endsWith('/data/prices.json')) {
    if (url.searchParams.has('fresh')) return; // Refresh button: straight to the network
    event.respondWith((async () => {
      const cache = await caches.open(DATA_CACHE);
      const hit = await cache.match(dataUrl());
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) await cache.put(dataUrl(), res.clone());
      return res;
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(SHELL_CACHE);
    const hit = (await cache.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? await cache.match('./') : undefined);
    if (hit) return hit;
    return fetch(req);
  })());
});
