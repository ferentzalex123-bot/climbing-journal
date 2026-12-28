/* Keeps the whole app on the phone, so it opens without signal. `node stamp.mjs` writes the version from the files themselves. */
const VERSION = 'ae98025230';
const FILES = ['./', 'app.js', 'logic.js', 'store.js', 'cloud.js', 'style.css', 'mountain.jpg', 'hanken.woff2', 'hanken-ext.woff2', 'mona.woff2', 'mona-ext.woff2', 'manifest.webmanifest', 'icon-192.png'];
const APP = 'app-' + VERSION;

self.addEventListener('install', e => {
  self.skipWaiting(); // safe: an open page has already loaded all its code
  e.waitUntil(caches.open(APP).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))));
});
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== APP).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  if (request.method === 'GET' && url.origin === location.origin) e.respondWith(caches.open(APP).then(c => c.match(request.mode === 'navigate' ? './' : request, { ignoreSearch: true })).then(hit => hit || fetch(request)));
});
