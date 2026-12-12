// contractor-ai service worker — offline shell + offline.html fallback. Never caches /api/ or cross-origin calls.
const CACHE='contractor-ai-shell-2026-12-11-v1';
const SHELL=["./", "./index.html", "./offline.html", "./privacy.html", "./manifest.webmanifest", "./icons/icon-192.png", "./screens/dashboard-mobile.png", "./screens/edit-estimate-mobile.png", "./screens/v09-customer-approved-mobile.png", "./screens/receipt-print-mobile.png"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('contractor-ai-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==self.location.origin||u.pathname.startsWith('/api/'))return;
  if(e.request.mode==='navigate'){
    e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c));}return r;}).catch(()=>caches.match(e.request).then(r=>r||caches.match('./offline.html'))));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request).then(r=>{if(r.ok&&r.type==='basic'){const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c));}return r;})));
});
