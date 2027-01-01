// Pings are kept only on this phone, in IndexedDB. Shared by the page and the service worker.
const Store = (() => {
  const KEEP = 100;
  const open = () => new Promise((ok, no) => {
    const r = indexedDB.open('ping', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('pings', { keyPath: 'id' }); r.result.createObjectStore('kv'); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  // Runs fn(store, list) in one transaction, so a ping arriving mid-tap is never lost.
  async function change(fn) {
    const db = await open();
    return new Promise((ok, no) => {
      const tx = db.transaction('pings', 'readwrite'), s = tx.objectStore('pings'), q = s.getAll();
      q.onsuccess = () => fn(s, q.result.sort((a, b) => b.at - a.at));
      tx.oncomplete = () => { db.close(); ok(); };
      tx.onerror = tx.onabort = () => { db.close(); no(tx.error); };
    });
  }
  async function all() { let out = []; await change((s, list) => { out = list; }); return out; }
  const add = (p) => change((s, list) => {
    // A newer ping from the same session replaces the older one.
    list.forEach((o) => { if (!o.seen && o.session === p.session) s.put({ ...o, seen: true }); });
    s.put({ ...p, seen: false });
    list.slice(KEEP - 1).forEach((o) => s.delete(o.id));
  });
  // The latest list of agents. Having one also means the Mac is paired.
  async function kv(mode, fn) {
    const db = await open();
    return new Promise((ok, no) => {
      const tx = db.transaction('kv', mode), q = fn(tx.objectStore('kv'));
      tx.oncomplete = () => { db.close(); ok(q.result); };
      tx.onerror = tx.onabort = () => { db.close(); no(tx.error); };
    });
  }
  const agents = () => kv('readonly', (s) => s.get('agents'));
  const setAgents = (at, list) => kv('readwrite', (s) => s.put({ at, list }, 'agents'));
  const cleanAgents = (l) => (Array.isArray(l) ? l : []).slice(0, 40).map((a) => ({
    project: String(a.p || '').slice(0, 40), name: String(a.n || '').slice(0, 60), doing: String(a.d || '').slice(0, 90),
    status: ['busy', 'wait'].includes(a.s) ? a.s : 'idle'
  }));
  const see = (id) => change((s, list) => list.forEach((o) => { if (o.id === id) s.put({ ...o, seen: true }); }));
  const clear = () => change((s) => s.clear());
  async function badge() {
    const n = (await all()).filter((p) => !p.seen && p.kind !== 'done').length;
    try { if (n) await navigator.setAppBadge(n); else await navigator.clearAppBadge(); } catch { /* not installed */ }
  }
  const VERB = { permission: 'needs you', question: 'needs you', idle: 'is waiting', done: 'is done' };
  const NAME = { claude: 'Claude', antigravity: 'Antigravity' };
  // Everything in a push is treated as plain text and given safe defaults.
  const clean = (d) => ({
    id: String(d.id || Date.now()), at: Number(d.at) || Date.now(), session: String(d.session || d.id || ''),
    agent: NAME[d.agent] ? d.agent : 'claude', kind: VERB[d.kind] ? d.kind : 'question',
    project: String(d.project || '').slice(0, 110), text: String(d.text || '').slice(0, 300)
  });
  return { all, add, agents, setAgents, cleanAgents, see, clear, badge, clean, VERB, NAME };
})();
