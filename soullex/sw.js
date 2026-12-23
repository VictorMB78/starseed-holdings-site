// Offline-first: the app shell is cached on install; word data is cached the first time it is used.
// v7 (Claude, 2026-12-22): js/app.bundle.js is js/app.js + its parts, translated so old phones (engine 69, 83) can run it.
// The shell is always fetched fresh (cache: 'reload') so an update never saves an old page by mistake.
// v6.1 (Claude, 2026-12-17): cleanup and reads touch ONLY SoulLex's own caches (other apps share this website).
// v6 (Claude, 2026-12-17): never let a page load fail. If the network is down or a page returns an error,
// show the cached app (index.html) instead. Chrome reports failed page loads inside the Play app (TWA) as crashes.
const CACHE = 'soullex-v7';
const SHELL = ['./', 'index.html', 'styles.css', 'js/compat.js', 'js/app.bundle.js', 'manifest.json', 'icon.svg', 'mark.svg', 'hero.svg', 'hero.avif', 'hero.webp', 'hero.jpg', 'icons/icon-192.png', 'icons/icon-512.png', 'privacy.html', 'LICENSES.html', 'data/words.tsv', 'data/shards/index.json', 'data/creative.json', 'data/sensitive.json'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('soullex-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
const mine = (req) => caches.open(CACHE).then((c) => c.match(req, { ignoreSearch: true }));
const shell = () => mine('index.html').then((r) => r || mine('./'));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const isPage = e.request.mode === 'navigate';
  e.respondWith(mine(e.request).then((hit) => hit || fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res; }
    return isPage ? shell().then((s) => s || res) : res;          // page error (404/5xx) -> cached app
  }).catch(() => (isPage ? shell() : Promise.reject(new Error('offline'))).then((s) => s || Response.error()))));  // offline -> cached app
});
