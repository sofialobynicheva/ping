importScripts('store.js');
const CACHE = 'ping-v26';
const SHELL = ['./', 'store.js', 'config.js', 'md.js', 'crew.js', 'app.js', 'left.js', 'style.css', 'michroma.woff2', 'space-mono.woff2', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];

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
    try { await Store.add(p); await Store.setAgents(p.at, Store.cleanAgents(d.agents), !!d.cut); await Store.setLink(d.link); await Store.badge(); } catch { /* the alert matters most */ }
    await self.registration.showNotification((p.agent === 'antigravity' ? 'Antigravity: ' : '') + (p.project || `${Store.NAME[p.agent]} ${Store.VERB[p.kind]}`), {
      body: (p.kind === 'done' ? 'Done. ' : '') + p.text, tag: p.session, icon: 'icon-512.png', data: { session: p.session }
    });
    (await self.clients.matchAll({ type: 'window' })).forEach((c) => c.postMessage('ping'));
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    // Saved first, so the app opens the right agent however iOS chooses to launch it.
    const session = (e.notification.data || {}).session || '';
    try { await Store.setOpen(session); } catch { /* still open the app */ }
    const [c] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (c) { c.postMessage('tapped'); await c.focus(); } else await self.clients.openWindow('./#open=' + encodeURIComponent(session));
  })());
});
