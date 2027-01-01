const $ = (id) => document.getElementById(id);
const ART = {
  claude: { color: '#d97757', rows: ['..############..', '..############..', '..##o######o##..', '..##o######o##..', '################', '################', '..############..', '..############..', '...#.#....#.#...', '...#.#....#.#...'] },
  antigravity: { color: '#5b8dff', rows: ['......####......', '.....######.....', '....########....', '...##o####o##...', '...##o####o##...', '...##########...', '..#####..#####..', '..####....####..', '.####......####.', '.###........###.'] }
};
const MARK = { permission: ['##', '##', '##', '..', '##'], question: ['####', '...#', '.##.', '....', '.##.'], idle: ['#.#.#'], done: ['....#', '...##', '#.##.', '###..', '.#...'], quiet: ['####', '..#.', '.#..', '####'] };
const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let scene = { agent: 'claude', mark: 'quiet' }, poked = -9, step = null, busy = false;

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
  try { await navigator.clipboard.writeText(code); } catch { say('Code is ready. Tap the button again to copy it.'); return false; }
  say('Copied. Now run the pair command on your Mac.');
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
  const list = await Store.all(), open = list.filter((p) => !p.seen), paired = localStorage.getItem('paired');
  // Stuck sessions first, then finished ones; newest first within each.
  const queue = [...open.filter((p) => p.kind !== 'done'), ...open.filter((p) => p.kind === 'done')], p = queue[0];
  step = null;
  if (p) {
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
    step = async () => { if (await copyCode((s) => { $('text').textContent = s; })) { localStorage.setItem('paired', '1'); return 'stay'; } return 'stay'; };
    show(['Pair your', 'Mac'], 'Copy the code, then on your Mac run', '~/ping/ping pair', 'Copy code');
  } else {
    scene = { agent: 'claude', mark: 'quiet' };
    show(['All', 'quiet'], 'Nothing needs you', 'Go do something fun.', '');
  }
  $('list').replaceChildren(...(list.length ? list.map(row) : [Object.assign(document.createElement('p'), { textContent: 'No pings yet.', style: 'padding:20px 0' })]));
  Store.badge(); wake();
}
function row(p) {
  const a = document.createElement('article'), art = ART[p.agent];
  const d = art.rows.map((r, y) => [...r].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('');
  a.innerHTML = `<svg viewBox="0 0 16 10" shape-rendering="crispEdges" aria-hidden="true"><path fill="${art.color}" d="${d}"/></svg><div><small><span></span><i></i></small><h3></h3><p></p></div>`;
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
$('tab').addEventListener('click', () => {
  const h = $('history').hidden; $('history').hidden = !h; $('now').hidden = h; $('tab').textContent = h ? 'Back' : 'History'; $('note').textContent = ''; scrollTo(0, 0); wake();
});
$('wipe').addEventListener('click', async () => { await Store.clear(); await render(); });
$('pair').addEventListener('click', () => {
  if (!installed || !canPush || Notification.permission !== 'granted') { $('note').textContent = 'Turn on pings first, from the main screen.'; return; }
  copyCode((s) => { $('note').textContent = s; });
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
setInterval(() => { if (!document.hidden && !busy && localStorage.getItem('paired')) render(); }, 60000);
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('message', render);
}
render();
