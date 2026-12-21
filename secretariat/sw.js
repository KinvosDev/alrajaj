const C='alr-v4',F=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).pathname.startsWith('/api/'))return;e.respondWith(fetch(e.request).then(r=>{if(r.ok&&new URL(e.request.url).origin===location.origin){const c=r.clone();caches.open(C).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match('index.html'))))});

self.addEventListener('push',e=>{e.waitUntil((async()=>{let n={title:'ONG AL-RABAJ',body:'Nouveauté dans votre espace.'};
 try{const s=await self.registration.pushManager.getSubscription();if(s){const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s.endpoint)),id=[...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('').slice(0,16),r=await fetch('/api/hub/notif/'+id);if(r.ok)n=await r.json()}}catch(_){}
 await self.registration.showNotification(n.title||'ONG AL-RABAJ',{body:n.body||'',icon:'icon-192.png',badge:'icon-192.png',tag:n.tag||'alr',renotify:true,data:{url:n.url||'./'}})})())});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil((async()=>{const cs=await clients.matchAll({type:'window',includeUncontrolled:true});for(const c of cs){if(c.url.indexOf(self.registration.scope)===0){await c.focus();return}}await clients.openWindow(self.registration.scope)})())});
