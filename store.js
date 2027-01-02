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
  // Agents hidden on this phone keep running. One that needs you stops being hidden, so its prompt can't be missed.
  const hidden = async () => (await kv('readonly', (s) => s.get('hidden'))) || [];
  const changeHidden = (s, fn) => { const q = s.get('hidden'); q.onsuccess = () => s.put(fn(q.result || []).slice(-200), 'hidden'); return q; };
  const setHidden = (id, on) => kv('readwrite', (s) => changeHidden(s, (ids) => [...ids.filter((x) => x !== id.slice(0, 8)), ...(on ? [id.slice(0, 8)] : [])]));
  // A ping only has room for so many agents. With part, the ones it left out stay as they were.
  const setAgents = (at, list, part) => kv('readwrite', (s) => {
    const stuck = list.filter((a) => a.status === 'wait').map((a) => a.id.slice(0, 8));
    if (stuck.length) changeHidden(s, (ids) => ids.filter((x) => !stuck.includes(x)));
    if (!part) return s.put({ at, list }, 'agents');
    const q = s.get('agents');
    q.onsuccess = () => s.put({ at, list: [...list, ...((q.result || {}).list || []).filter((a) => !list.some((b) => b.id.slice(0, 8) === a.id.slice(0, 8)))] }, 'agents');
    return q;
  });
  const cleanAgents = (l) => (Array.isArray(l) ? l : []).slice(0, 200).map((a) => ({
    project: String(a.p || '').slice(0, 40), name: String(a.n || '').slice(0, 60), doing: String(a.d || '').slice(0, 90),
    agent: a.g === 'antigravity' ? a.g : 'claude', id: String(a.id || '').slice(0, 36), canReply: !!a.r, since: Number(a.t) || 0, status: ['busy', 'wait', 'shell'].includes(a.s) ? a.s : 'idle'
  }));
  // Where the Mac can be reached: only ever an address on a private Tailscale network.
  const link = () => kv('readonly', (s) => s.get('link'));
  const setLink = (l) => (l && /^https:\/\/[a-z0-9.-]+\.ts\.net$/.test(l.url) && typeof l.token === 'string' ? kv('readwrite', (s) => s.put({ url: l.url, token: l.token }, 'link')) : null);
  // The agent whose notification was just tapped. Kept for a minute, in case iOS reloads the app while opening it.
  const setOpen = (session) => (session ? kv('readwrite', (s) => s.put({ session, at: Date.now() }, 'open')) : null);
  async function tapped() {
    const o = await kv('readonly', (s) => s.get('open'));
    return o && Date.now() - o.at < 60000 ? o : { session: '', at: 0 };
  }
  // Clears pings that were already dealt with on the Mac, going by the live list.
  const settle = (at, agents) => change((s, list) => list.forEach((p) => {
    if (p.seen || p.session.length !== 36 || at < p.at + 8000) return;
    const a = agents.find((x) => p.session.startsWith(x.id)), stuck = p.kind === 'permission' || p.kind === 'question';
    if (p.kind !== 'done' && (!a || (stuck ? a.status !== 'wait' : a.status === 'busy'))) s.put({ ...p, seen: true });
  }));
  const seeSession = (id) => change((s, list) => list.forEach((p) => { if (!p.seen && p.session.startsWith(id)) s.put({ ...p, seen: true }); }));
  const seeAll = () => change((s, list) => list.forEach((p) => { if (!p.seen) s.put({ ...p, seen: true }); }));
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
  return { all, add, agents, setAgents, hidden, setHidden, cleanAgents, link, setLink, setOpen, tapped, settle, seeSession, seeAll, clear, badge, clean, VERB, NAME };
})();
