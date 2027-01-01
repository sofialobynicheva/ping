const $ = (id) => document.getElementById(id);
const ART = {
  claude: { color: '#d97757', rows: ['..############..', '..############..', '..##o######o##..', '..##o######o##..', '################', '################', '..############..', '..############..', '...#.#....#.#...', '...#.#....#.#...'] },
  antigravity: { color: '#5b8dff', rows: ['......####......', '.....######.....', '....########....', '...##o####o##...', '...##o####o##...', '...##########...', '..#####..#####..', '..####....####..', '.####......####.', '.###........###.'] }
};
const MARK = { permission: ['##', '##', '##', '..', '##'], question: ['####', '...#', '.##.', '....', '.##.'], idle: ['#.#.#'], done: ['....#', '...##', '#.##.', '###..', '.#...'], quiet: ['####', '..#.', '.#..', '####'] };
const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let scene = { agent: 'claude', mark: 'quiet' }, poked = -9, step = null, busy = false, paired = false, mac = null, live = false, crewNow = [], target = null, widgetCode = '';

// ---- the robot
function draw(ms) {
  const cv = $('cv'), t = ms / 1000, W = cv.clientWidth, H = cv.clientHeight, D = Math.min(devicePixelRatio || 1, 3);
  if (W && H) {
    if (cv.width !== Math.round(W * D) || cv.height !== Math.round(H * D)) { cv.width = Math.round(W * D); cv.height = Math.round(H * D); }
    const g = cv.getContext('2d'), still = calm.matches, art = ART[scene.agent], grav = scene.agent === 'antigravity', quiet = scene.mark === 'quiet';
    // 16 pixels wide; 20 tall leaves room for the mark above and the shadow below.
    const U = Math.max(4, Math.floor(Math.min(W / 18, H / 20, 20) * D)), x0 = Math.round((cv.width - 16 * U) / 2), y0 = Math.round((cv.height - 20 * U) / 2) + 7 * U;
    g.clearRect(0, 0, cv.width, cv.height);
    const px = (x, y, c, a) => { g.globalAlpha = a; g.fillStyle = c; g.fillRect(x0 + x * U, y0 + y * U, U, U); };
    const beat = still ? 0 : Math.floor(t * 4), wave = !still && !grav && scene.mark === 'permission' && beat % 12 < 6;
    let up = !still && grav && !quiet ? [0, 1, 1, 0][Math.floor(t * 1.6) % 4] : 0;
    if (t - poked < 0.45) up = 2;
    const shut = quiet || (!still && t % 3.6 < 0.14);
    for (let x = 3 + up; x < 13 - up; x++) px(x, grav ? 12 : 10, '#f4f4f5', 0.13);
    art.rows.forEach((r, y) => [...r].forEach((ch, x) => {
      if (ch === '.') return;
      const a = quiet ? 0.55 : 1;
      if (ch === 'o') { if (shut && r === art.rows[y + 1]) px(x, y - up, art.color, a); return; }
      const arm = wave && x > 13 && (y === 4 || y === 5) ? (beat % 2 ? 3 : 2) : 0;
      px(x, y - up - arm, art.color, a);
    }));
    const m = MARK[scene.mark], bob = !still && beat % 4 > 1 ? Math.round(U / 2) : 0, u = Math.round(U * 0.8);
    g.globalAlpha = quiet ? 0.5 : 1; g.fillStyle = '#f4f4f5';
    m.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '#') g.fillRect(Math.round(cv.width / 2 - r.length * u / 2) + x * u, y0 - 2 * U - bob - (m.length - y) * u, u, u); }));
  }
  if (!document.hidden && !$('now').hidden) requestAnimationFrame(draw); else drawing = false;
}
let drawing = false;
const wake = () => { if (!drawing && !document.hidden && !$('now').hidden) { drawing = true; requestAnimationFrame(draw); } };
$('cv').addEventListener('pointerdown', () => { poked = performance.now() / 1000; });

// ---- setup
const key = () => Uint8Array.from(atob(VAPID_PUBLIC.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const withTimeout = (p) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timed out')), 20000))]);
async function subscribe() {
  const reg = await withTimeout(navigator.serviceWorker.ready);
  return (await reg.pushManager.getSubscription()) || withTimeout(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key() }));
}
async function copyCode(say) {
  let code;
  try { code = btoa(JSON.stringify({ sub: await subscribe(), app: location.origin })); } catch (e) { say('Could not turn on pings: ' + e.message); return false; }
  try { await navigator.clipboard.writeText(code); } catch {
    $('code').value = code; $('code').hidden = false; say('Select the code below and copy it, then run ~/ping/ping pair on your Mac.'); return false;
  }
  $('code').hidden = true; say('Copied. Now run ~/ping/ping pair on your Mac.');
  return true;
}
function show(title, project, text, button, count, steps) {
  $('title').replaceChildren(...title.map((t) => Object.assign(document.createElement('span'), { textContent: t })));
  $('project').textContent = project; $('text').textContent = text; $('count').textContent = count || '';
  $('go').hidden = !button; $('go').textContent = button || '';
  $('steps').hidden = !steps; $('steps').replaceChildren(...(steps || []).map((s) => Object.assign(document.createElement('li'), { textContent: s })));
}

// ---- screens
const ago = (at) => { const m = Math.max(0, Math.round((Date.now() - at) / 60000)); return m < 1 ? 'now' : m < 60 ? m + ' min' : m < 1440 ? Math.round(m / 60) + ' hr' : new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); };
async function render() {
  const list = await Store.all(), open = list.filter((p) => !p.seen), crew = await Store.agents();
  mac = (await Store.link()) || null; crewNow = crew ? crew.list : [];
  paired = !!crew;
  // Stuck sessions first, then finished ones; newest first within each.
  const queue = [...open.filter((p) => p.kind !== 'done'), ...open.filter((p) => p.kind === 'done')], p = queue[0];
  step = null; $('answer').hidden = true; $('widget').hidden = !mac;
  if (p) {
    const who = agentFor(p); $('answer').hidden = !who; $('answer').onclick = () => openAgent(who);
    scene = { agent: p.agent, mark: p.kind }; step = () => Store.see(p.id);
    show([Store.NAME[p.agent], Store.VERB[p.kind]], p.project, p.text, 'Got it', queue.length > 1 ? `1 of ${queue.length}` : ago(p.at));
  } else if (!installed) {
    scene = { agent: 'claude', mark: 'permission' };
    show(['Add me', 'first'], 'Put Ping on your Home Screen', '', '', '', ['Open this page in Safari', 'Tap Share, then Add to Home Screen', 'Open Ping from its new icon']);
  } else if (!canPush || Notification.permission === 'denied') {
    scene = { agent: 'claude', mark: 'question' };
    show(['Pings', 'are off'], 'Notifications are blocked', 'Turn them on in Settings, under Notifications, then Ping.', '');
  } else if (Notification.permission !== 'granted') {
    scene = { agent: 'claude', mark: 'permission' };
    step = async () => { if (await Notification.requestPermission() === 'granted') await subscribe(); };
    show(['Turn on', 'pings'], 'One tap, then Allow', 'So I can reach you when Claude needs you.', 'Turn on');
  } else if (!paired) {
    scene = { agent: 'claude', mark: 'idle' };
    step = async () => { await copyCode((s) => { $('project').textContent = ''; $('text').textContent = s; }); return 'stay'; };
    show(['Pair your', 'Mac'], 'Copy the code, then on your Mac run', '~/ping/ping pair', 'Copy code');
  } else {
    scene = { agent: 'claude', mark: 'quiet' };
    show(['All', 'quiet'], 'Nothing needs you', 'Go do something fun.', '');
  }
  $('list').replaceChildren(...(list.length ? list.map(row) : [Object.assign(document.createElement('p'), { textContent: 'No pings yet.', style: 'padding:20px 0' })]));
  team(crew); Store.badge(); wake();
}
const pix = (agent) => {
  const art = ART[agent], d = art.rows.map((r, y) => [...r].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('');
  return `<svg viewBox="0 0 16 10" shape-rendering="crispEdges" aria-hidden="true"><path fill="${art.color}" d="${d}"/></svg>`;
};
function team(crew) {
  const list = crew ? crew.list : [], n = list.filter((a) => a.status === 'busy').length, by = new Map();
  $('working').textContent = `${n} working`;
  $('asof').textContent = live ? (list.length ? '' : 'No agents are running.') : mac ? `Can't reach your Mac. Is Tailscale on? Last seen ${ago(crew.at) === 'now' ? 'just now' : ago(crew.at) + ' ago'}.` : crew ? `As of ${ago(crew.at) === 'now' ? 'just now' : ago(crew.at) + ' ago'}. Updates with each ping.` : 'Your agents show up here after the first ping.';
  $('asof').hidden = !$('asof').textContent; $('new').hidden = !mac;
  list.forEach((a) => by.set(a.project, [...(by.get(a.project) || []), a]));
  $('crew').replaceChildren(...[...by].flatMap(([project, as]) => {
    const h = document.createElement('h3'); h.innerHTML = pix('claude') + '<span></span>'; h.lastChild.textContent = project;
    return [h, ...as.map((a) => {
      const e = document.createElement('div'); e.className = 'a ' + a.status; e.innerHTML = '<strong><span></span><i></i></strong><p></p>';
      e.querySelector('span').textContent = a.name; e.querySelector('i').textContent = { busy: 'Working', wait: 'Needs you', shell: 'Background', idle: 'Idle' }[a.status]; e.querySelector('p').textContent = a.doing;
      if (mac) { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: a.name }); e.querySelector('span').replaceChildren(b); e.onclick = () => openAgent(a); }
      return e;
    })];
  }));
}
function row(p) {
  const a = document.createElement('article');
  a.innerHTML = `${pix(p.agent)}<div><small><span></span><i></i></small><h3></h3><p></p></div>`;
  a.querySelector('span').textContent = `${Store.NAME[p.agent]} · ${ago(p.at)}`;
  a.querySelector('i').textContent = p.seen ? '' : p.kind === 'done' ? 'Done' : 'Waiting';
  a.querySelector('h3').textContent = p.project; a.querySelector('p').textContent = p.text;
  return a;
}
$('go').addEventListener('click', async () => {
  if (!step || busy) return;
  busy = true;
  try { if (await step() !== 'stay') await render(); } catch (e) { $('text').textContent = 'That did not work: ' + e.message; } finally { busy = false; }
});
// Tapping the open tab again goes back to the robot.
const tabs = [...document.querySelectorAll('.tab')];
const go = (to) => { ['now', 'agents', 'reply', 'fresh', 'history'].forEach((id) => { $(id).hidden = id !== to; }); tabs.forEach((b) => b.setAttribute('aria-pressed', b.dataset.to === to)); $('note').textContent = ''; document.body.classList.toggle('chat', to === 'reply'); if (to !== 'reply') $('rtext').blur(); scrollTo(0, 0); wake(); };
// Follow the visible area as the keyboard opens and closes.
const vv = window.visualViewport;
function fit() {
  if (!vv) return;
  const log = $('log'), end = log.scrollHeight - log.scrollTop - log.clientHeight < 120, css = document.documentElement.style;
  css.setProperty('--tall', vv.height + 'px'); css.setProperty('--top', vv.offsetTop + 'px');
  document.body.classList.toggle('keys', document.activeElement === $('rtext') && screen.height - vv.height > 200);
  if (end) log.scrollTop = log.scrollHeight;
}
if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); fit(); }
tabs.forEach((b) => b.addEventListener('click', () => go($(b.dataset.to).hidden ? b.dataset.to : 'now')));
go('now');
// ---- talking to the Mac, over Tailscale
const agentFor = (p) => (mac && p.agent === 'claude' && crewNow.find((a) => a.id && p.session.startsWith(a.id))) || null;
async function ask(path, body, ms = 7000) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), ms);
  try {
    const r = await fetch(mac.url + path, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: { Authorization: 'Bearer ' + mac.token }, signal: stop.signal, cache: 'no-store' });
    return await r.json();
  } finally { clearTimeout(timer); }
}
let asking = false;
// Tapping a notification lands on that agent, ready to answer.
async function openTapped() {
  const session = await Store.takeOpen();
  mac = (await Store.link()) || null;
  if (!session || session.length !== 36 || !mac) return;
  const p = (await Store.all()).find((x) => x.session === session), a = crewNow.find((x) => x.id && session.startsWith(x.id));
  openAgent(a || { id: session.slice(0, 8), name: p ? p.project : 'Claude', doing: '' });
  await Store.seeSession(session);
}
async function refresh() {
  if (asking || document.hidden) return;
  asking = true;
  try {
    mac = (await Store.link()) || null;
    if (!mac) return;
    const d = await ask('/status'), list = Store.cleanAgents(d.agents);
    if (!Array.isArray(d.agents)) throw new Error(d.error);
    live = true; await Store.setAgents(d.at, list); await Store.settle(d.at, list);
  } catch { live = false; } finally { asking = false; }
  if (!busy) await render();
}
// One agent: its whole conversation, updating live, with a reply box.
const SAY = { wait: 'Needs you.', busy: 'Working. You can reply when it stops.', shell: 'Background task running. You can reply.', idle: 'Waiting for you. You can reply.' };
function openAgent(a) {
  if (!target || target.id !== a.id) $('rtext').value = '';
  $('menu').hidden = true; $('write').hidden = false;
  target = { id: a.id, retry: null, menu: '', items: [], more: false, first: true };
  $('rname').textContent = a.name; $('rstate').textContent = 'Loading...'; $('rnote').textContent = ''; $('log').replaceChildren();
  go('reply'); grow(); fit(); readLog();
}
function line(m) {
  if (m.w !== 'step') {
    const e = Object.assign(document.createElement('div'), { className: m.w === 'you' ? 'you' : 'claude' });
    try { if (m.w === 'you') e.textContent = m.t; else e.append(...Md.render(m.t)); } catch { e.textContent = m.t; e.className += ' raw'; }
    return e;
  }
  const d = document.createElement('details'), s = Object.assign(document.createElement('summary'), { textContent: m.t });
  if (m.o === undefined) d.className = 'run';
  d.append(s, Object.assign(document.createElement('pre'), { textContent: [m.n + (m.d ? ': ' + m.d : ''), m.o === undefined ? 'Still running, or no result.' : m.o].filter(Boolean).join('\n\n') }));
  return d;
}
// A permission prompt or question, answered with buttons instead of text.
function drawMenu(t, d) {
  const m = d.menu, key = m ? m.key : '';
  $('menu').hidden = !m; $('write').hidden = d.s === 'wait';
  if (t.menu === key) return;
  t.menu = key;
  if (!m) return;
  $('rnote').textContent = ''; $('mtext').textContent = m.text; $('mopts').className = m.permission ? '' : 'list';
  $('mopts').replaceChildren(...m.options.map((o) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'btn', textContent: o.label });
    if (o.more) b.append(Object.assign(document.createElement('small'), { textContent: o.more }));
    b.onclick = async () => {
      const all = [...$('mopts').children], id = crypto.randomUUID();
      all.forEach((x) => { x.disabled = true; }); $('rnote').textContent = 'Sending...';
      let note;
      try { const r = await ask('/choose', { id, session: t.id, key, n: o.n }, 15000); note = r.ok ? `${o.label}: done.` : r.error || 'That did not work.'; if (r.ok) { await Store.seeSession(t.id); refresh(); } }
      catch { note = "Can't reach your Mac, so I don't know if that went through. Check before trying again."; }
      if (t !== target) return;
      all.forEach((x) => { x.disabled = false; }); await readLog(); $('rnote').textContent = note;
    };
    return b;
  }));
}
// Redraws only the messages that changed, so open steps and the scroll position stay put.
const older = Object.assign(document.createElement('button'), { id: 'older', type: 'button', className: 'btn', textContent: 'Show earlier' });
function drawLog(t, items) {
  const was = t.nodes || new Map(), nodes = new Map(), count = {};
  let changed = items.length !== t.items.length;
  items.forEach((m) => {
    const key = m.i + '.' + (count[m.i] = (count[m.i] || 0) + 1), json = JSON.stringify(m), had = was.get(key);
    if (had && had.json === json) { nodes.set(key, had); return; }
    const node = line(m); changed = true;
    if (had && had.node.open) node.open = true;
    nodes.set(key, { json, node });
  });
  t.items = items; t.nodes = nodes;
  if (changed || older.isConnected !== t.more) $('log').replaceChildren(...(t.more ? [older] : []), ...[...nodes.values()].map((n) => n.node));
  return changed;
}
older.addEventListener('click', async () => {
  const t = target;
  if (!t || t.paging || !t.items.length) return;
  t.paging = true; older.textContent = 'Loading...';
  let label = 'Show earlier';
  try {
    const first = t.items[0].i, d = await ask(`/log?id=${t.id}&n=80&before=${first}`, null, 20000);
    if (!Array.isArray(d.log)) throw new Error(d.error);
    if (t === target && t.items[0].i === first) {
      const page = $('log'), tall = page.scrollHeight, top = page.scrollTop;
      t.more = d.more && d.log.length > 0; drawLog(t, [...d.log, ...t.items]);
      // Land on the messages that just loaded, with the old top one still in view.
      page.scrollTop = Math.max(0, top + page.scrollHeight - tall - page.clientHeight * 0.75);
    }
  } catch { label = 'Could not load. Try again'; } finally { t.paging = false; older.textContent = label; }
});
async function readLog() {
  const t = target;
  if (!t || t.loading || $('reply').hidden || document.hidden) return;
  t.loading = true;
  try {
    const d = await ask(`/log?id=${t.id}&n=80`, null, 12000);
    if (t !== target) return;
    if (!Array.isArray(d.log)) { $('rstate').textContent = d.error || 'That did not work.'; return; }
    drawMenu(t, d); if (d.n) $('rname').textContent = d.n;
    const can = d.r && (d.s === 'idle' || d.s === 'shell');
    $('rstate').textContent = d.r ? (d.s === 'wait' && !d.menu ? "Needs you, but I can't show all of this prompt here. Answer it on your Mac." : SAY[d.s] || SAY.idle) : 'Read only: this one is not running in tmux.';
    $('box').hidden = !d.r; $('send').disabled = t.sending || !can;
    // Keep what was loaded before this page, unless so much happened in between that there's a gap.
    const from = d.log.length ? d.log[0].i : 0, joined = t.items.some((m) => m.i >= from), kept = joined ? t.items.filter((m) => m.i < from) : [];
    if (!kept.length) t.more = d.more;
    const page = $('log'), end = t.first || page.scrollHeight - page.scrollTop - page.clientHeight < 120;
    if (drawLog(t, [...kept, ...d.log]) && end) page.scrollTop = page.scrollHeight;
    t.first = false;
  } catch { if (t === target) $('rstate').textContent = "Can't reach your Mac. Is Tailscale on?"; } finally { t.loading = false; }
}
setInterval(readLog, 3000);
const grow = () => { const b = $('rtext'); b.style.height = '50px'; b.style.height = Math.max(50, Math.min(160, b.scrollHeight + 2)) + 'px'; };
$('rtext').addEventListener('input', () => { if (target) target.retry = null; grow(); });
$('box').addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = $('rtext').value.trim(), to = target;
  if (!text || !to || to.sending) return;
  to.sending = true; $('send').disabled = true; $('rnote').textContent = 'Sending...';
  // The same id is reused when retrying, so the Mac never types a message twice.
  to.retry = to.retry || crypto.randomUUID();
  let note;
  try {
    const d = await ask('/reply', { id: to.retry, session: to.id, text }, 25000);
    note = d.ok || d.error || 'That did not work.'; to.retry = null;
    if (d.ok) { if (to === target) { $('rtext').value = ''; grow(); } await Store.seeSession(to.id); refresh(); }
  } catch { note = "Can't reach your Mac. Check that Tailscale is on, then tap Send again."; }
  to.sending = false;
  if (to === target) { $('rnote').textContent = note; $('send').disabled = false; readLog(); }
});
// Starting a new session on the Mac.
let launch = null;
const canStart = () => { $('launch').disabled = !!(launch && launch.busy) || $('where').disabled || !$('task').value.trim(); };
$('new').addEventListener('click', async () => {
  go('fresh'); $('fnote').textContent = ''; canStart();
  try {
    const d = await ask('/folders'), was = $('where').value;
    if (!Array.isArray(d.folders)) throw new Error(d.error);
    $('where').replaceChildren(...d.folders.map((f) => new Option(f.name, f.path)));
    if (d.folders.some((f) => f.path === was)) $('where').value = was;
    $('where').disabled = !d.folders.length;
    if (!d.folders.length) $('fnote').textContent = 'No projects yet. Open Claude Code in a folder on your Mac once, and it shows up here.';
  } catch { $('fnote').textContent = "Can't reach your Mac. Is Tailscale on?"; }
  canStart();
});
['task', 'where'].forEach((id) => $(id).addEventListener('input', () => { if (launch && !launch.busy) launch = null; canStart(); }));
$('start').addEventListener('submit', async (e) => {
  e.preventDefault();
  const folder = $('where').value, text = $('task').value.trim(), name = $('where').selectedOptions[0].text;
  if (!text || (launch && launch.busy)) return;
  // The same id is reused when retrying, so one tap never starts two sessions.
  const job = launch = launch || { id: crypto.randomUUID() };
  job.busy = true; canStart(); $('task').readOnly = true; $('fnote').textContent = 'Starting Claude on your Mac...';
  try {
    const d = await ask('/start', { id: job.id, folder, text }, 60000);
    launch = null;
    if (d.session) {
      $('task').value = ''; $('fnote').textContent = '';
      if (!$('fresh').hidden) { openAgent({ id: d.session, name }); $('rnote').textContent = d.ok; }
      refresh();
    } else $('fnote').textContent = d.error || 'That did not work.';
  } catch { $('fnote').textContent = "Lost the connection to your Mac. Tap Start again to check. It won't start twice."; }
  job.busy = false; $('task').readOnly = false; canStart();
});
$('widget').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(widgetCode.replace('__URL__', mac.url).replace('__TOKEN__', mac.token));
    $('note').textContent = 'Copied. Paste it into a new script in Scriptable. Keep it private: it can read and reply to your agents.';
  } catch { $('note').textContent = 'Could not copy. Tap it again.'; }
});
fetch('widget.js').then((r) => r.text()).then((t) => { widgetCode = t; }).catch(() => {});
$('wipe').addEventListener('click', async () => { await Store.clear(); await render(); });
$('pair').addEventListener('click', () => {
  if (!installed || !canPush || Notification.permission !== 'granted') { $('note').textContent = 'Turn on pings first, from the main screen.'; return; }
  copyCode((s) => { $('note').textContent = s; });
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { render().then(openTapped).then(refresh); readLog(); } });
setInterval(refresh, 10000);
setInterval(() => { if (!document.hidden && !busy && paired) render(); }, 60000);
if ('serviceWorker' in navigator) {
  // Switch to a new version as soon as it's ready, unless a reply is being written.
  const had = navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !$('rtext').value && !$('task').value) location.reload(); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => {});
  navigator.serviceWorker.addEventListener('message', () => render().then(openTapped).then(refresh));
}
render().then(openTapped).then(refresh);
