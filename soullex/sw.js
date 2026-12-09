// Offline-first: the app shell is cached on install; word data is cached the first time it is used.
const CACHE = 'soullex-v5';
const SHELL = ['./', 'index.html', 'styles.css', 'js/app.js', 'js/lexicon.js', 'js/creative.js', 'js/student.js', 'manifest.json', 'icon.svg', 'mark.svg', 'hero.svg', 'hero.avif', 'hero.webp', 'hero.jpg', 'icons/icon-192.png', 'icons/icon-512.png', 'privacy.html', 'LICENSES.html', 'data/words.tsv', 'data/shards/index.json', 'data/creative.json', 'data/sensitive.json'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  })));
});
