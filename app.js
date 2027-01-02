const $ = (id) => document.getElementById(id);
const ART = {
  claude: { color: '#d97757', rows: ['..############..', '..############..', '..##o######o##..', '..##o######o##..', '################', '################', '..############..', '..############..', '...#.#....#.#...', '...#.#....#.#...'],
    open: [[4, 2], [4, 3], [11, 2], [11, 3]], happy: [[4, 2], [3, 3], [5, 3], [11, 2], [10, 3], [12, 3]], smile: [[6, 4], [9, 4], [7, 5], [8, 5]], blush: [[3, 5], [12, 5]] },
  antigravity: { color: '#5b8dff', rows: ['......####......', '.....######.....', '....#o####o#....', '...##o####o##...', '...##########...', '..############..', '..############..', '.#####....#####.', '.####......####.', '.###........###.'],
    open: [[5, 2], [5, 3], [10, 2], [10, 3]], happy: [[5, 2], [4, 3], [6, 3], [10, 2], [9, 3], [11, 3]], smile: [[6, 4], [9, 4], [7, 5], [8, 5]], blush: [[3, 5], [12, 5]] }
};
const MARK = { permission: ['##', '##', '##', '..', '##'], question: ['####', '...#', '.##.', '....', '.##.'], idle: ['#.#.#'], done: ['....#', '...##', '#.##.', '###..', '.#...'], };
const HEART = ['.#.#.', '#####', '#####', '.###.', '..#..'];
const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let scene = { agent: 'claude', mark: 'quiet' }, poked = -9, step = null, busy = false, paired = false, setup = false, booted = false, mac = null, live = false, crewNow = [], target = null;

// ---- the robot
function draw(ms) {
  const cv = $('cv'), t = ms / 1000, W = cv.clientWidth, H = cv.clientHeight, D = Math.min(devicePixelRatio || 1, 3);
  if (W && H) {
    if (cv.width !== Math.round(W * D) || cv.height !== Math.round(H * D)) { cv.width = Math.round(W * D); cv.height = Math.round(H * D); }
    const g = cv.getContext('2d'), still = calm.matches;
    // The two of them holding hands, 31 pixels wide; 20 tall leaves room for the heart above and the shadow below.
    const U = Math.max(3, Math.floor(Math.min(W / 32, H / 20, 16) * D)), left = Math.round((cv.width - 31 * U) / 2), y0 = Math.round((cv.height - 20 * U) / 2) + 7 * U;
    const beat = still ? 0 : Math.floor(t * 4), hop = t - poked < 0.45 ? 2 : 0, swing = still || hop ? 0 : [0, 0, 1, 1][beat % 4];
    g.clearRect(0, 0, cv.width, cv.height);
    const px = (x, y, c, a = 1) => { g.globalAlpha = a; g.fillStyle = c; g.fillRect(left + x * U, y0 + y * U, U, U); };
    Object.keys(ART).forEach((who, i) => {
      const art = ART[who], grav = who === 'antigravity', pinged = scene.mark !== 'quiet' && scene.agent === who, x0 = i * 15;
      const up = hop || (!still && grav ? [0, 1, 1, 0][Math.floor(t * 1.6) % 4] : 0), blink = !still && (t + i * 1.3) % 3.6 < 0.14;
      for (let x = 3 + up; x < 13 - up; x++) px(x0 + x, grav ? 12 : 10, '#f4f4f5', 0.13);
      // Wide open eyes when it needs you, smiling ones the rest of the time.
      const face = pinged ? art.open : art.happy, cut = new Set((blink && pinged ? art.smile : [...face, ...art.smile]).map((p) => p.join()));
      const wave = pinged && !grav && scene.mark === 'permission' && !still && beat % 12 < 6 ? (beat % 2 ? 3 : 2) : 0;
      art.rows.forEach((r, y) => [...r].forEach((ch, x) => {
        if (ch === '.' || cut.has(x + ',' + y)) return;
        const hand = !grav && x > 13 && (y === 4 || y === 5), free = !grav && x < 2 && (y === 4 || y === 5);
        px(x0 + x, y - up + (hand ? swing : 0) - (free ? wave : 0), art.color);
      }));
      art.blush.forEach(([x, y]) => px(x0 + x, y - up, '#ff8fa3'));
      if (grav) for (const y of [4, 5]) for (const x of [16, 17]) px(x, y - hop + swing, art.color);
      if (!pinged) return;
      const m = MARK[scene.mark], bob = !still && beat % 4 > 1 ? Math.round(U / 2) : 0, u = Math.round(U * 0.85);
      g.globalAlpha = 1; g.fillStyle = '#f4f4f5';
      m.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '#') g.fillRect(Math.round(left + (x0 + 8) * U - r.length * u / 2) + x * u, y0 - 2 * U - bob - (m.length - y) * u, u, u); }));
    });
    if (scene.mark === 'quiet') {
      const big = !still && beat % 6 < 2 ? 1 : 0.85, u = U * big;
      g.globalAlpha = 1; g.fillStyle = '#ff5d73';
      HEART.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '#') g.fillRect(Math.round(left + 16 * U + (x - 2.5) * u), Math.round(y0 - 3.5 * U + (y - 2) * u), Math.ceil(u), Math.ceil(u)); }));
    }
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
  const list = await Store.all(), crew = await Store.agents();
  mac = (await Store.link()) || null; crewNow = crew ? crew.list : []; hiddenNow = await Store.hidden();
  paired = !!crew; step = null; setup = true;
  if (!installed) {
    scene = { agent: 'claude', mark: 'permission' };
    show(['Add me', 'first'], 'Put Swarm on your Home Screen', '', '', '', ['Open this page in Safari', 'Tap Share, then Add to Home Screen', 'Open Swarm from its new icon']);
  } else if (!canPush || Notification.permission === 'denied') {
    scene = { agent: 'claude', mark: 'question' };
    show(['Pings', 'are off'], 'Notifications are blocked', 'Turn them on in Settings, under Notifications, then Swarm.', '');
  } else if (Notification.permission !== 'granted') {
    scene = { agent: 'claude', mark: 'permission' };
    step = async () => { if (await Notification.requestPermission() === 'granted') await subscribe(); };
    show(['Turn on', 'pings'], 'One tap, then Allow', 'So I can reach you when Claude needs you.', 'Turn on');
  } else if (!paired) {
    scene = { agent: 'claude', mark: 'idle' };
    step = async () => { await copyCode((s) => { $('project').textContent = ''; $('text').textContent = s; }); return 'stay'; };
    show(['Pair your', 'Mac'], 'Copy the code, then on your Mac run', '~/ping/ping pair', 'Copy code');
  } else setup = false;
  // The first screen is only for setting up. After that the app opens on the agents.
  if (setup && !booted) go('now'); else if (!setup && !$('now').hidden) go('agents');
  booted = true;
  $('list').replaceChildren(...(list.length ? list.map(row) : [Object.assign(document.createElement('p'), { textContent: 'No pings yet.', style: 'padding:20px 0' })]));
  team(crew); Store.badge(); wake();
}
const pix = (agent) => {
  const art = ART[agent], d = art.rows.map((r, y) => [...r].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('');
  return `<svg viewBox="0 0 16 10" shape-rendering="crispEdges" aria-hidden="true"><path fill="${art.color}" d="${d}"/></svg>`;
};
let hiddenNow = [], unfolded = false;
const isHidden = (id) => hiddenNow.includes(id.slice(0, 8));
function team(crew) {
  const all = crew ? crew.list : [], list = all.filter((a) => !isHidden(a.id)), away = all.filter((a) => isHidden(a.id)), n = list.filter((a) => a.status === 'busy').length, by = new Map();
  $('working').textContent = `${n} working`;
  $('asof').textContent = live ? (list.length ? '' : away.length ? 'All your agents are hidden.' : 'No agents are running.') : mac ? `${trouble || 'Connecting to your Mac.'} Last seen ${ago(crew.at) === 'now' ? 'just now' : ago(crew.at) + ' ago'}.` : crew ? `As of ${ago(crew.at) === 'now' ? 'just now' : ago(crew.at) + ' ago'}. Updates with each ping.` : 'Your agents show up here after the first ping.';
  $('asof').hidden = !$('asof').textContent; $('new').hidden = $('find').hidden = !mac;
  const old = stale();
  if (query.length > 1) { $('crew').replaceChildren(...results(all)); return; }
  // One section per project: whoever needs you, then the ones at work. Its idle ones open from the heading.
  list.forEach((a) => by.set(a.project, [...(by.get(a.project) || []), a]));
  const rank = (as) => (as.some((a) => a.status === 'wait') ? 0 : as.some((a) => a.status !== 'idle') ? 1 : 2), quiet = list.every((a) => a.status === 'idle');
  const order = [...by].sort(([p, as], [q, bs]) => rank(as) - rank(bs) || p.localeCompare(q));
  $('crew').replaceChildren(...order.map(([p, as]) => {
    const s = document.createElement('section'), h = document.createElement('h3'), g = document.createElement('div'), idle = as.filter((a) => a.status === 'idle').length, open = idleOpen.has(p) ? idleOpen.get(p) : quiet;
    h.textContent = p; g.className = 'grid'; g.append(...as.filter((a) => open || a.status !== 'idle').map(tile)); s.append(h, g);
    if (idle) {
      const b = Object.assign(document.createElement('button'), { type: 'button', innerHTML: `<span></span><i>${idle} idle</i>` });
      b.firstChild.textContent = p; b.setAttribute('aria-expanded', open); b.onclick = () => { idleOpen.set(p, !open); render(); };
      h.replaceChildren(b);
    }
    return s;
  }), ...(away.length ? hiddenRows(away) : []), ...(live && old.length ? [oldButton(old.length)] : []));
}
const idleOpen = new Map();
// ---- finding an agent
let query = '', found = { q: '', list: [] }, seekTimer = 0;
function results(all) {
  const q = query.toLowerCase(), said = found.q === query ? found.list : null;
  const hits = all.map((a) => ({ a, named: `${a.name} ${a.project}`.toLowerCase().includes(q), hit: said && said.find((f) => a.id.startsWith(f.id)) })).filter((x) => x.named || x.hit).sort((x, y) => y.named - x.named);
  if (!hits.length) return [Object.assign(document.createElement('p'), { className: 'none', textContent: said ? 'Nothing found.' : 'Searching...' })];
  return hits.map(({ a, hit }) => {
    const e = agentRow(a), p = e.querySelector('p'), text = (hit && hit.hit) || a.project, i = text.toLowerCase().indexOf(q);
    p.textContent = text;
    if (i >= 0 && hit && hit.hit) p.replaceChildren(text.slice(0, i), Object.assign(document.createElement('mark'), { textContent: text.slice(i, i + q.length) }), text.slice(i + q.length));
    return e;
  });
}
function seek(on) {
  $('seek').hidden = !on; $('find').setAttribute('aria-expanded', on);
  if (on) $('seek').focus(); else { $('seek').value = query = ''; render(); }
}
$('find').addEventListener('click', () => { const away = $('agents').hidden; if (away) go('agents'); seek(away || $('seek').hidden); });
$('seek').addEventListener('input', () => {
  query = $('seek').value.trim().replace(/\s+/g, ' '); clearTimeout(seekTimer); render();
  const q = query;
  if (q.length > 1) seekTimer = setTimeout(async () => {
    let list = [];
    try { list = (await ask('/search?q=' + encodeURIComponent(q), null, 15000)).found || []; } catch { /* names still work */ }
    if (q === query) { found = { q, list }; render(); }
  }, 350);
});
// ---- closing agents nobody has used for a day
const stale = () => crewNow.filter((a) => a.status === 'idle' && a.canReply && a.since && Date.now() - a.since > 86400000);
const oldButton = (n) => Object.assign(document.createElement('button'), { id: 'stale', type: 'button', textContent: `Clean up ${n} idle for over a day`, onclick: tidy });
function tidy() {
  $('tnote').textContent = '';
  $('olds').replaceChildren(...stale().sort((a, b) => a.project.localeCompare(b.project) || a.since - b.since).map((a) => {
    const e = document.createElement('label'); e.className = 'old'; e.innerHTML = '<input type="checkbox"><span><strong></strong><small></small></span>';
    // A CEO runs a team, so it's only closed if you pick it yourself.
    const c = e.querySelector('input'); c.checked = !/\bceo\b/i.test(a.name.replace(/[-_]/g, ' ')); c.value = a.id; c.onchange = sweepText;
    e.querySelector('strong').textContent = Crew.short(a); e.querySelector('small').textContent = `${a.project}, idle since ${new Date(a.since).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
    return e;
  }));
  sweepText(); go('tidy'); scrollTo(0, 0);
}
const picked = () => [...document.querySelectorAll('#olds input:checked')];
function sweepText() { const n = picked().length; $('sweep').textContent = `Close ${n}`; $('sweep').disabled = !n; }
$('sweep').addEventListener('click', async () => {
  const list = picked(); let closed = 0, left = '', lost = false;
  document.querySelectorAll('#olds input').forEach((c) => { c.disabled = true; }); $('sweep').disabled = true;
  for (const c of list) {
    $('tnote').textContent = `Closing ${closed + 1} of ${list.length}...`;
    try { const d = await ask('/close', { id: crypto.randomUUID(), session: c.value, old: true }, 20000); if (d.ok) { closed++; c.closest('label').remove(); } else left = d.error || 'That did not work.'; }
    catch (e) { left = await why(e); lost = true; break; }
  }
  document.querySelectorAll('#olds input').forEach((c) => { c.disabled = false; }); sweepText();
  $('tnote').textContent = `Closed ${closed}.` + (left ? ` ${list.length - closed} still open: ${left}` : '');
  if (!lost) await refresh();
  if (!left && !$('tidy').hidden) go('agents');
});
const STATE = { busy: 'Working', wait: 'Needs you', shell: 'Background', idle: 'Idle' };
function tile(a, i) {
  const e = Object.assign(document.createElement('button'), { type: 'button', className: 't ' + a.status, disabled: !mac, title: a.name });
  e.innerHTML = Crew.draw(a) + '<span><strong></strong><i></i></span>'; e.style.setProperty('--i', i % 5);
  e.querySelector('strong').textContent = Crew.short(a); e.querySelector('i').textContent = a.status === 'wait' ? a.doing || STATE.wait : STATE[a.status];
  e.onclick = () => openAgent(a);
  return e;
}
function agentRow(a) {
  const e = document.createElement('div'); e.className = 'a ' + a.status; e.innerHTML = '<strong><span></span><i></i></strong><p></p>';
  e.querySelector('span').textContent = a.name; e.querySelector('i').textContent = { busy: 'Working', wait: 'Needs you', shell: 'Background', idle: 'Idle' }[a.status]; e.querySelector('p').textContent = a.doing;
  if (mac) { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: a.name }); e.querySelector('span').replaceChildren(b); e.onclick = () => openAgent(a); }
  return e;
}
// Folded away at the bottom: the agents hidden on this phone, each with a way back.
function hiddenRows(away) {
  const fold = Object.assign(document.createElement('button'), { id: 'away', type: 'button', textContent: `Hidden (${away.length})` });
  fold.setAttribute('aria-expanded', unfolded); fold.onclick = () => { unfolded = !unfolded; render(); };
  return [fold, ...(unfolded ? away.map((a) => {
    const e = agentRow(a), b = Object.assign(document.createElement('button'), { type: 'button', className: 'show', textContent: 'Show', ariaLabel: `Show ${a.name} in the list` });
    b.onclick = async (ev) => { ev.stopPropagation(); await Store.setHidden(a.id, false); await render(); };
    e.querySelector('i').replaceWith(b);
    return e;
  }) : [])];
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
const tabs = [...document.querySelectorAll('.tab')];
// Having looked through History counts as having seen what's in it, which clears the number on the icon.
const looked = () => { if (!$('history').hidden) Store.seeAll().then(() => { Store.badge(); render(); }); };
const go = (to) => { if (to !== 'history') looked(); ['now', 'agents', 'reply', 'diff', 'fresh', 'tidy', 'left', 'history'].forEach((id) => { $(id).hidden = id !== to; }); tabs.forEach((b) => b.setAttribute('aria-pressed', b.dataset.to === to)); $('note').textContent = ''; document.body.classList.toggle('chat', to === 'reply'); if (to !== 'reply') $('rtext').blur(); scrollTo(0, 0); wake(); };
// Follow the visible area as the keyboard opens and closes.
const vv = window.visualViewport;
function fit() {
  if (!vv) return;
  const css = document.documentElement.style, keys = screen.height - vv.height > 200;
  // iOS gives a Home Screen app the whole screen only while its page is at least that tall. The chat is pinned, so without this its page is empty and iOS takes the status bar's height off the bottom.
  css.setProperty('--full', (installed && innerWidth === screen.width ? screen.height : 0) + 'px');
  // Pinned to the edges the phone gives the app. Only the keyboard, which covers part of that, needs measuring.
  if (keys) { css.setProperty('--tall', vv.height + 'px'); css.setProperty('--top', vv.offsetTop + 'px'); } else { css.removeProperty('--tall'); css.setProperty('--top', '0px'); }
  document.body.classList.toggle('keys', document.activeElement === $('rtext') && keys);
}
// Messages scroll behind the message box, so the last one needs room to clear it.
// Where you were is noted as you scroll, because by the time a resize is reported the chat has already moved.
let low = true;
$('log').addEventListener('scroll', () => { const l = $('log'); low = l.scrollHeight - l.scrollTop - l.clientHeight < 120; }, { passive: true });
const sized = new ResizeObserver(() => {
  document.documentElement.style.setProperty('--box', $('box').offsetHeight + 'px');
  if (low) $('log').scrollTop = $('log').scrollHeight;
});
sized.observe($('box')); sized.observe($('log'));
if (vv) { addEventListener('resize', fit); ['focus', 'blur'].forEach((k) => $('rtext').addEventListener(k, fit)); vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); fit(); }
tabs.forEach((b) => b.addEventListener('click', () => go(!$(b.dataset.to).hidden ? (setup ? 'now' : 'agents') : b.dataset.to)));
$('out').addEventListener('click', () => go('agents'));
$('brand').addEventListener('click', () => go(setup ? 'now' : 'agents'));
go('agents');
// ---- talking to the Mac, over Tailscale
const agentFor = (p) => (mac && crewNow.find((a) => a.id && p.session.startsWith(a.id))) || null;
async function ask(path, body, ms = 7000) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), ms);
  try {
    const r = await fetch(mac.url + path, { method: body ? 'POST' : 'GET', body: body instanceof Blob ? body : body && JSON.stringify(body), headers: { Authorization: 'Bearer ' + mac.token }, signal: stop.signal, cache: 'no-store' });
    return await r.json();
  } finally { clearTimeout(timer); }
}
// What this phone says about its screen, for fixing layouts that only go wrong on the real thing.
// Why the Mac didn't answer, as far as the phone can tell.
let trouble = '';
async function why(e) {
  if (navigator.onLine === false) return 'Your phone is offline.';
  if (e && e.name === 'AbortError') return "Your Mac isn't answering. It may be asleep or offline.";
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 4000);
  try { await fetch(mac.url + '/', { mode: 'no-cors', cache: 'no-store', signal: stop.signal }); return "Your Mac is on, but Swarm isn't answering there. It restarts by itself, so give it a minute."; }
  catch (x) { return x.name === 'AbortError' ? "Your Mac isn't answering. It may be asleep or offline." : "Can't find your Mac. Is Tailscale on, on this phone?"; } finally { clearTimeout(timer); }
}
const shape = () => { const b = (id) => Math.round($(id).getBoundingClientRect().bottom), p = getComputedStyle(document.body); return [screen.height, innerHeight, Math.round(vv ? vv.height : 0), Math.round(vv ? vv.offsetTop : 0), document.documentElement.clientHeight, Math.round(document.body.getBoundingClientRect().bottom), b('write'), b('box'), parseInt(p.paddingTop), document.body.classList.contains('keys') ? 1 : 0].join('.'); };
let asking = false;
// Tapping a notification lands in that agent's chat, ready to answer.
let opened = 0;
async function openTapped(arriving) {
  mac = (await Store.link()) || null;
  const hash = decodeURIComponent((location.hash.match(/^#open=(.*)$/) || [])[1] || ''), tap = await Store.tapped(), all = await Store.all();
  if (hash) history.replaceState(null, '', location.pathname);
  let session = hash || (tap.at !== opened ? tap.session : '');
  if (tap.at) opened = tap.at;
  // iOS doesn't always say which notification was tapped. But a tapped one is gone from the list, so a new ping without one was it.
  if (!session && arriving === true && !$('agents').hidden) {
    const p = all.filter((x) => !x.seen && Date.now() - x.at < 3600000).sort((a, b) => b.at - a.at)[0];
    try { if (p && !(await (await navigator.serviceWorker.getRegistration()).getNotifications()).some((n) => n.tag === p.session)) session = p.session; } catch { /* stay here */ }
  }
  if (!mac || session.length !== 36) return;
  const p = all.find((x) => x.session === session), a = crewNow.find((x) => x.id && session.startsWith(x.id));
  openAgent(a || { id: session.slice(0, 8), name: p ? p.project : 'Claude', agent: p ? p.agent : 'claude' }, p && p.text);
  await Store.seeSession(session); Store.badge();
}
async function refresh() {
  if (asking || document.hidden) return;
  asking = true;
  try {
    mac = (await Store.link()) || null;
    if (!mac) return;
    const d = await ask('/status'), list = Store.cleanAgents(d.agents);
    if (!Array.isArray(d.agents)) throw new Error(d.error);
    live = true; trouble = ''; await Store.setAgents(d.at, list); await Store.settle(d.at, list);
  } catch (e) { live = false; if (mac) trouble = await why(e); } finally { asking = false; }
  if (!busy) await render();
  drawNext();
}
// What you've typed but not sent, for each agent. An answer to a question is kept apart from a message.
// "r" is the id of a try that may have arrived, reused so the Mac never types a message twice.
let drafts = {};
try { drafts = JSON.parse(localStorage.getItem('drafts')) || {}; } catch { /* start empty */ }
const pics = new Map(), slot = (t) => t.id.slice(0, 8) + (t.own ? '?' : '');
const keepDrafts = () => { try { localStorage.setItem('drafts', JSON.stringify(Object.fromEntries(Object.entries(drafts).slice(-60)))); } catch { /* only kept until the app closes */ } };
function saveDraft(retry) {
  if (!target) return;
  const k = slot(target), t = $('rtext').value; delete drafts[k];
  if (t || retry) drafts[k] = { t, r: retry || '' };
  if (shots.r.length) pics.set(k, shots.r); else pics.delete(k);
  keepDrafts();
}
function loadDraft() { const k = slot(target); $('rtext').value = (drafts[k] || {}).t || ''; shots.r = pics.get(k) || []; drawShots('r'); }
function dropDraft(k, text) { if (!drafts[k] || drafts[k].t.trim() === text) { delete drafts[k]; pics.delete(k); keepDrafts(); if (target && slot(target) === k) { loadDraft(); grow(); } } }
// Whoever else needs you, longest waiting first.
function drawNext() {
  const list = live && target ? crewNow.filter((a) => a.status === 'wait' && !target.id.startsWith(a.id.slice(0, 8))).sort((a, b) => a.since - b.since) : [], b = $('next');
  b.hidden = !list.length;
  if (!list.length) return;
  b.firstChild.textContent = `Next: ${Crew.short(list[0], true)}`; b.lastChild.textContent = list.length > 1 ? `${list.length} need you` : 'Needs you'; b.onclick = () => openAgent(list[0]);
}
// A message that goes out when the agent stops.
function drawKept(k) {
  $('kept').hidden = !k;
  if (k) { $('kept').querySelector('b').textContent = k.why ? `Not sent yet: ${k.why}` : 'Sends when it stops'; $('kept').querySelector('span').textContent = k.text || `${k.photos} photo${k.photos > 1 ? 's' : ''}`; }
}
$('unkeep').addEventListener('click', async () => {
  const t = target; $('unkeep').disabled = true;
  try {
    const d = await ask('/unkeep', { id: crypto.randomUUID(), session: t.id }, 15000);
    if (d.ok) {
      const k = t.id.slice(0, 8), had = drafts[k] || { t: '' };
      drafts[k] = { t: [d.text, had.t].filter(Boolean).join('\n\n'), r: '' }; pics.set(k, [...d.photos.map((name) => ({ name, url: '' })), ...(pics.get(k) || [])].slice(0, 4)); keepDrafts();
      if (t === target) { drawKept(null); loadDraft(); grow(); $('rnote').textContent = ''; }
    } else if (t === target) $('rnote').textContent = d.error;
  } catch (e) { const said = await why(e); if (t === target) $('rnote').textContent = said; }
  $('unkeep').disabled = false; readLog();
});
// One agent: its whole conversation, updating live, with a reply box.
const SAY = { wait: 'Needs you', busy: 'Working', shell: 'Background task running', idle: 'Idle', ended: 'Ended' };
const face = (t, status, agent) => { const key = status + agent + t.name; if (t.face !== key) { t.face = key; $('rbot').innerHTML = Crew.draw({ name: t.name, agent, status }); $('rbot').className = $('rstate').className = status; } };
function openAgent(a, said) {
  $('sure').hidden = true; $('tools').hidden = true; $('box').classList.remove('sending');
  $('menu').hidden = true; $('write').hidden = false;
  target = { id: a.id, name: a.name, own: false, menu: '', items: [], more: false, first: true };
  $('kept').hidden = true; loadDraft(); drawNext();
  face(target, a.status || 'idle', a.agent || 'claude');
  $('rname').textContent = a.project ? Crew.short(a, true) : a.name; $('rstate').textContent = 'Loading...'; $('rnote').textContent = ''; $('log').replaceChildren(...(said ? [line({ w: 'claude', t: said })] : []));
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
  // Words meant as a message never turn into an answer: each has its own draft.
  const own = !!(m && m.own);
  if (own !== t.own) { saveDraft((drafts[slot(t)] || {}).r); t.own = own; loadDraft(); grow(); }
  $('menu').hidden = !m; $('write').hidden = !d.r || (d.s === 'wait' && !own) || !$('sure').hidden; $('rshots').hidden = $('write').hidden; $('write').classList.toggle('own', own);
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
    const first = t.items[0].i, d = await ask(`/log?v=${shape()}&id=${t.id}&n=80&before=${first}`, null, 20000);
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
    const d = await ask(`/log?v=${shape()}&id=${t.id}&n=80`, null, 12000);
    if (t !== target) return;
    if (!Array.isArray(d.log)) { $('rstate').textContent = d.error || 'That did not work.'; return; }
    drawMenu(t, d); face(t, d.s === 'ended' ? 'idle' : d.s, d.g);
    const can = d.r && (d.s === 'wait' ? t.own : d.s !== 'ended'); drawKept(d.kept);
    t.status = d.s; $('tools').hidden = false; $('halt').hidden = d.s !== 'busy' || !d.r; $('end').hidden = !d.r; $('hide').hidden = d.s === 'wait' || d.s === 'ended'; $('hide').lastChild.textContent = isHidden(t.id) ? 'Show' : 'Hide';
    $('rstate').textContent = d.s === 'ended' ? SAY.ended : d.r ? (d.s === 'wait' && !d.menu ? "Needs you, but I can't show all of this prompt here. Answer it on your Mac." : SAY[d.s] || SAY.idle) : 'Read only: this one is not running in tmux.';
    $('rtext').placeholder = t.own ? 'Or type your own answer' : d.s === 'busy' ? 'Sends when it stops' : 'Message'; $('send').disabled = t.sending || !can; ready();
    // Keep what was loaded before this page, unless so much happened in between that there's a gap.
    const from = d.log.length ? d.log[0].i : 0, joined = t.items.some((m) => m.i >= from), kept = joined ? t.items.filter((m) => m.i < from) : [];
    if (!kept.length) t.more = d.more;
    const page = $('log'), end = t.first || page.scrollHeight - page.scrollTop - page.clientHeight < 120;
    if (drawLog(t, [...kept, ...d.log]) && end) page.scrollTop = page.scrollHeight;
    t.first = false;
  } catch (e) { const said = await why(e); if (t === target) $('rstate').textContent = said; } finally { t.loading = false; }
}
setInterval(readLog, 3000);
const grow = () => { const b = $('rtext'); b.style.height = '46px'; b.style.height = Math.max(46, Math.min(160, b.scrollHeight)) + 'px'; ready(); };
const ready = () => $('send').classList.toggle('ready', !$('send').disabled && !!($('rtext').value.trim() || shots.r.length));
$('rtext').addEventListener('input', () => { saveDraft(); grow(); });
// Photos: made smaller on the phone first, which also removes where they were taken.
const shots = { r: [], f: [] };
function drawShots(k) {
  $(k + 'shots').replaceChildren(...shots[k].map((p) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', ariaLabel: 'Remove photo' });
    b.style.backgroundImage = `url(${p.url})`; b.onclick = () => { shots[k] = shots[k].filter((x) => x !== p); changed(k); };
    return b;
  }));
}
function changed(k) { drawShots(k); if (k === 'r') { saveDraft(); ready(); fit(); } else { if (launch && !launch.busy) launch = null; canStart(); } }
async function shrink(file) {
  const url = URL.createObjectURL(file), img = new Image();
  try {
    img.src = url; await img.decode();
    const k = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
    return { blob, url: URL.createObjectURL(blob) };
  } finally { URL.revokeObjectURL(url); }
}
for (const k of ['r', 'f']) $(k + 'pick').addEventListener('change', async (e) => {
  const files = [...e.target.files], say = $(k === 'r' ? 'rnote' : 'fnote'); e.target.value = ''; say.textContent = '';
  for (const f of files) {
    if (shots[k].length >= 4) { say.textContent = 'Up to 4 photos at a time.'; break; }
    try { shots[k].push(await shrink(f)); } catch { say.textContent = "Couldn't read that photo."; }
  }
  changed(k);
});
async function upload(list) {
  for (const p of list) if (!p.name) {
    const d = await ask('/photo', p.blob, 60000);
    if (!d.photo) throw new Error(d.error);
    p.name = d.photo;
  }
  return list.map((p) => p.name);
}
// Stop, close, and what changed.
async function act(path, wait, ms) {
  const t = target; $('rnote').textContent = wait;
  let d;
  try { d = await ask(path, { id: crypto.randomUUID(), session: t.id }, ms); } catch { d = { error: "Can't reach your Mac, so I don't know if that worked." }; }
  if (t === target) { $('rnote').textContent = d.ok || d.error || 'That did not work.'; readLog(); }
  return !!d.ok && t === target;
}
$('halt').addEventListener('click', async () => { $('halt').disabled = true; await act('/stop', 'Stopping...', 15000); $('halt').disabled = false; });
// Hiding only changes this phone's list. The agent keeps running.
$('hide').addEventListener('click', async () => {
  const t = target, on = !isHidden(t.id);
  await Store.setHidden(t.id, on); await render();
  if (t !== target) return;
  if (on) { target = null; go('agents'); } else { $('hide').lastChild.textContent = 'Hide'; $('rnote').textContent = 'Back in your list.'; }
});
const sure = (on) => { $('sure').hidden = !on; $('write').hidden = on || (target && target.status === 'wait' && !target.own); };
$('end').addEventListener('click', () => {
  $('sure').firstChild.textContent = `Close ${$('rname').textContent}?${target.status === 'busy' ? " It's still working." : target.status === 'shell' ? ' Its background task stops too.' : ''} You can resume the conversation later on your Mac.`;
  sure(true);
});
$('no').addEventListener('click', () => sure(false));
$('yes').addEventListener('click', async () => { $('yes').disabled = true; const ok = await act('/close', 'Closing...', 20000); $('yes').disabled = false; sure(false); if (ok) { target = null; go('agents'); refresh(); } });
function fileRow(f) {
  const d = document.createElement('details'), s = document.createElement('summary'), n = document.createElement('span');
  n.textContent = f.f + (f.k ? ` (${f.k})` : ''); s.append(n);
  for (const [k, sign] of [['a', '+'], ['d', '-']]) if (f[k]) s.append(Object.assign(document.createElement('i'), { className: k === 'a' ? 'plus' : 'minus', textContent: sign + f[k] }));
  d.append(s);
  d.addEventListener('toggle', () => {
    if (!d.open || d.childElementCount > 1) return;
    if (f.p) {
      const pre = document.createElement('pre'), box = document.createElement('div');
      box.append(...f.p.split('\n').map((l) => Object.assign(document.createElement('span'), { className: { '+': 'plus', '-': 'minus', '@': 'hunk' }[l[0]] || '', textContent: l })));
      pre.append(box); d.append(pre);
    }
    if (f.note || !f.p) d.append(Object.assign(document.createElement('p'), { textContent: f.note || 'No lines changed.' }));
  });
  return d;
}
const title = (t) => Object.assign(document.createElement('h3'), { textContent: t });
$('diffs').addEventListener('click', async () => {
  const t = target; go('diff'); $('dstate').textContent = 'Loading...'; $('dfiles').replaceChildren(); $('dlog').replaceChildren();
  try {
    const d = await ask(`/changes?id=${t.id}`, null, 20000);
    if (t !== target) return;
    if (!Array.isArray(d.files)) { $('dstate').textContent = d.error || 'That did not work.'; return; }
    $('dstate').textContent = d.git ? `${d.branch ? 'On ' + d.branch + '. ' : ''}Includes changes from any other agent in this folder.` : "This folder doesn't use git, so you only see files edited directly, not by commands.";
    $('dfiles').replaceChildren(title(d.git ? 'Not committed yet' : 'Edited files'), ...(d.files.length ? d.files.map(fileRow) : [Object.assign(document.createElement('p'), { textContent: 'Nothing.' })]), ...(d.more ? [Object.assign(document.createElement('p'), { textContent: `And ${d.more} more new files.` })] : []));
    if (d.commits.length) $('dlog').replaceChildren(title('Commits since it started'), ...d.commits.map((c) => {
      const e = document.createElement('details'), s = document.createElement('summary'), n = document.createElement('span');
      n.textContent = c.s; s.append(n, Object.assign(document.createElement('i'), { textContent: ago(c.t * 1000) })); e.append(s);
      e.addEventListener('toggle', async () => {
        if (!e.open || e.childElementCount > 1) return;
        const p = Object.assign(document.createElement('p'), { textContent: 'Loading...' }); e.append(p);
        try { const r = await ask(`/changes?id=${t.id}&c=${c.h}`, null, 20000); if (r.files.length) p.replaceWith(...r.files.map(fileRow)); else p.textContent = 'Nothing to show.'; } catch { p.remove(); e.open = false; }
      });
      return e;
    }));
  } catch (e) { $('dstate').textContent = await why(e); }
});
$('back').addEventListener('click', () => { if (target) { go('reply'); fit(); readLog(); } else go('agents'); });
$('box').addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = $('rtext').value.trim(), to = target, photos = to && to.own ? [] : shots.r, k = to && slot(to), key = to && to.menu;
  if ((!text && !photos.length) || !to || to.sending) return;
  const path = to.own ? '/answer' : to.status === 'busy' ? '/keep' : '/reply', id = (drafts[k] || {}).r || crypto.randomUUID();
  to.sending = true; $('send').disabled = true; $('box').classList.add('sending'); $('rnote').textContent = 'Sending...'; saveDraft(id);
  let note;
  try {
    const names = await upload(photos), d = await ask(path, { id, session: to.id, text, photos: names, key }, 30000);
    note = d.ok || d.error || 'That did not work.';
    if (d.ok) { dropDraft(k, text); await Store.seeSession(to.id); refresh(); } else if (drafts[k]) { drafts[k].r = ''; keepDrafts(); }
    if (d.ok && path === '/keep') note = '';
  } catch (e) { note = `${await why(e)} Tap Send again to check. It won't send twice.`; }
  to.sending = false; if (to === target) $('box').classList.remove('sending');
  if (to === target) { await readLog(); $('rnote').textContent = note; $('send').disabled = false; ready(); }
});
// Starting a new session on the Mac.
let launch = null, helper = 'claude', places = [];
function drawPlaces() {
  const was = $('where').value, list = places.filter((f) => helper === 'antigravity' || f.claude);
  document.querySelectorAll('.who').forEach((b) => b.setAttribute('aria-pressed', b.dataset.who === helper));
  $('where').replaceChildren(...list.map((f) => new Option(f.name, f.path)));
  if (list.some((f) => f.path === was)) $('where').value = was;
  $('where').disabled = !list.length; $('task').placeholder = `What should ${Store.NAME[helper]} do?`;
  trustNote(); canStart();
}
function trustNote() {
  const f = places.find((x) => x.path === $('where').value);
  $('trust').hidden = !(helper === 'antigravity' && f && !f.antigravity);
}
document.querySelectorAll('.who').forEach((b) => { b.innerHTML = pix(b.dataset.who) + '<span></span>'; b.lastChild.textContent = Store.NAME[b.dataset.who]; b.onclick = () => { helper = b.dataset.who; if (launch && !launch.busy) launch = null; drawPlaces(); }; });
const canStart = () => { $('launch').disabled = !!(launch && launch.busy) || $('where').disabled || !($('task').value.trim() || shots.f.length); };
$('new').addEventListener('click', async () => {
  go('fresh'); $('fnote').textContent = ''; canStart();
  try {
    const d = await ask('/folders');
    if (!Array.isArray(d.folders)) throw new Error(d.error);
    places = d.folders; drawPlaces();
    if (!d.folders.length) $('fnote').textContent = 'No projects yet. Open Claude Code in a folder on your Mac once, and it shows up here.';
  } catch (e) { $('fnote').textContent = await why(e); }
  canStart();
});
['task', 'where'].forEach((id) => $(id).addEventListener('input', () => { if (launch && !launch.busy) launch = null; trustNote(); canStart(); }));
$('start').addEventListener('submit', async (e) => {
  e.preventDefault();
  const folder = $('where').value, text = $('task').value.trim(), name = $('where').selectedOptions[0].text;
  if ((!text && !shots.f.length) || (launch && launch.busy)) return;
  // The same id is reused when retrying, so one tap never starts two sessions.
  const job = launch = launch || { id: crypto.randomUUID() };
  job.busy = true; canStart(); $('task').readOnly = true; $('fnote').textContent = `Starting ${Store.NAME[helper]} on your Mac...`;
  try {
    const photos = await upload(shots.f), d = await ask('/start', { id: job.id, agent: helper, trust: !$('trust').hidden, folder, text, photos }, 60000);
    launch = null;
    if (d.session) {
      $('task').value = ''; shots.f = []; drawShots('f'); $('fnote').textContent = '';
      if (!$('fresh').hidden) { openAgent({ id: d.session, name }); $('rnote').textContent = d.ok; }
      refresh();
    } else $('fnote').textContent = d.error || 'That did not work.';
  } catch { $('fnote').textContent = "Lost the connection to your Mac. Tap Start again to check. It won't start twice."; }
  job.busy = false; $('task').readOnly = false; canStart();
});
$('wipe').addEventListener('click', async () => { await Store.clear(); await render(); });
$('pair').addEventListener('click', () => {
  if (!installed || !canPush || Notification.permission !== 'granted') { $('note').textContent = 'Turn on pings first, by tapping Swarm.'; return; }
  copyCode((s) => { $('note').textContent = s; });
});
addEventListener('hashchange', () => openTapped());
document.addEventListener('visibilitychange', () => { if (document.hidden) looked(); else { render().then(() => openTapped(true)).then(refresh); readLog(); } });
setInterval(refresh, 10000);
setInterval(() => { if (!document.hidden && !busy && paired) render(); }, 60000);
if ('serviceWorker' in navigator) {
  // Switch to a new version as soon as it's ready, unless a reply is being written.
  const had = navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !$('rtext').value && !$('task').value && !$('lidea').value && !shots.r.length && !shots.f.length) location.reload(); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => {});
  navigator.serviceWorker.addEventListener('message', () => render().then(() => openTapped()).then(refresh));
}
render().then(() => openTapped(true)).then(refresh);
