/* Trollie service worker: the app opens offline; code updates arrive on the next launch. */
const CACHE = 'trollie-v10';
const SHELL = ['./', './index.html', './styles.css', './app.js', './knowledge.js', './nicotine.js', './manifest.webmanifest',
  './vendor/barcode-detector.js', './vendor/zxing_reader.wasm', './icons/apple-touch-icon.png', './icons/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const heavy = /\/(vendor|icons)\//.test(url.pathname);
  if (heavy) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; })));
    return;
  }
  // always ask the server for the newest copy (no-cache skips the browser's 10-minute HTTP cache); fall back to the saved copy offline
  e.respondWith(fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(hit => hit || caches.match('./index.html'))));
});
