importScripts('store.js');
const CACHE = 'ping-v4';
const SHELL = ['./', 'store.js', 'config.js', 'app.js', 'widget.js', 'style.css', 'press-start.woff2', 'space-mono.woff2', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((ks) => Promise.all(ks.filter((k) => k.startsWith('ping-') && k !== CACHE).map((k) => caches.delete(k))))
  .then(() => self.clients.claim())));

// Newest version when online, saved copy when offline.
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(u.href, { cache: 'no-cache' }).then((r) => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data.json(); } catch { /* still show something: iOS requires it */ }
  const p = Store.clean(d);
  e.waitUntil((async () => {
    try { await Store.add(p); await Store.setAgents(p.at, Store.cleanAgents(d.agents)); await Store.setLink(d.link); await Store.badge(); } catch { /* the alert matters most */ }
    await self.registration.showNotification(`${Store.NAME[p.agent]} ${Store.VERB[p.kind]}`, {
      body: [p.project, p.text].filter(Boolean).join(': '), tag: p.session, icon: 'icon-512.png'
    });
    (await self.clients.matchAll({ type: 'window' })).forEach((c) => c.postMessage('ping'));
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((cs) => (cs[0] ? cs[0].focus() : self.clients.openWindow('./'))));
});
