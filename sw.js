/* Keeps the whole app on the phone, so it opens without signal. `node stamp.mjs` writes the version from the files themselves. */
const VERSION = 'd419fea57f';
const FILES = ['./', 'app.js', 'logic.js', 'store.js', 'cloud.js', 'style.css', 'mountain.jpg', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const APP = 'app-' + VERSION, FONTS = 'fonts';

self.addEventListener('install', e => {
  self.skipWaiting(); // safe: an open page has already loaded all its code
  e.waitUntil(caches.open(APP).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== APP && k !== FONTS).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET') return;
  if (url.origin === location.origin) e.respondWith(caches.open(APP).then(c => c.match(request.mode === 'navigate' ? './' : request, { ignoreSearch: true })).then(hit => hit || fetch(request)));
  else if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) e.respondWith(caches.open(FONTS).then(async c => { const hit = await c.match(request); if (hit) return hit; const r = await fetch(request); if (r.ok) c.put(request, r.clone()); return r; }));
});
