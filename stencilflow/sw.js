// This app moved to /linetoskin/. This file takes the old saved copy off the phone and opens the new page.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>/^stencilflow-/.test(x)).map(x=>caches.delete(x)))).then(()=>self.registration.unregister()).then(()=>self.clients.matchAll({type:'window'})).then(w=>Promise.all(w.map(c=>c.navigate(c.url).catch(()=>{}))))));
