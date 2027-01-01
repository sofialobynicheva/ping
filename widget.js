// Ping widget for Scriptable. In the Ping app, tap History, then Copy widget, and paste here.
// Private once filled in: the token below can read and reply to your agents.
const MAC = '__URL__', TOKEN = '__TOKEN__';
const GLYPHS = {"A":"386cc6c6fec6c600","B":"fcc6c6fcc6c6fc00","C":"3c66c0c0c0663c00","D":"f8ccc6c6c6ccf800","E":"fec0c0fcc0c0fe00","F":"fec0c0fcc0c0c000","G":"3e60c0cec6663e00","H":"c6c6c6fec6c6c600","I":"7e18181818187e00","J":"0606060606c67c00","K":"c6ccd8f0f8dcce00","L":"6060606060607e00","M":"c6eefed6d6c6c600","N":"c6e6f6decec6c600","O":"7cc6c6c6c6c67c00","P":"fcc6c6c6fcc0c000","Q":"7cc6c6c6decc7a00","R":"fcc6c6cef8dcce00","S":"7cc6c07c06c67c00","T":"7e18181818181800","U":"c6c6c6c6c6c67c00","V":"c6c6c6ee7c381000","W":"d6d6d6d6feee4400","X":"c6c66c386cc6c600","Y":"6666663c18181800","Z":"fe0e1c3870e0fe00","0":"384cc6c6c6643800","1":"1838181818187e00","2":"7cc60e3c78e0fe00","3":"7e0c183c06c67c00","4":"1c3c6cccfe0c0c00","5":"fcc0fc0606c67c00","6":"3c60c0fcc6c67c00","7":"fec60c1830303000","8":"78c4e4789e867c00","9":"7cc6c67e060c7800","-":"0000007e00000000",".":"0000000000303000",":":"0030300030300000","/":"0204081020408000","'":"3030300000000000","!":"3838383030003000","?":"7cfec60c38003800","&":"70d8d870dacc7e00","+":"0018187e18180000","_":"00000000000000fe","(":"0c18303030180c00",")":"6030181818306000","…":"0000000000929200"};
const CLAUDE = ['..############..', '..############..', '..##o######o##..', '..##o######o##..', '################', '################', '..############..', '..############..', '...#.#....#.#...', '...#.#....#.#...'];
const INK = new Color('#f4f4f5'), DIM = new Color('#b0b0b8'), HOT = new Color('#fb923c');
const family = config.widgetFamily || 'medium', lock = family.startsWith('accessory');

// Draws pixel text with the app's font.
function words(text, px, color) {
  const s = [...text.toUpperCase()].map((c) => GLYPHS[c] || GLYPHS[c.normalize('NFD')[0]] || (c === ' ' ? '0000000000000000' : GLYPHS['-']));
  const d = new DrawContext(); d.size = new Size(Math.max(1, s.length * 8 * px), 8 * px); d.opaque = false; d.respectScreenScale = true; d.setFillColor(color);
  s.forEach((g, i) => { for (let y = 0; y < 8; y++) { const row = parseInt(g.slice(y * 2, y * 2 + 2), 16); for (let x = 0; x < 8; x++) if (row & (128 >> x)) d.fillRect(new Rect((i * 8 + x) * px, y * px, px, px)); } });
  return d.getImage();
}
function robot(px, asleep) {
  const d = new DrawContext(); d.size = new Size(16 * px, 10 * px); d.opaque = false; d.respectScreenScale = true; d.setFillColor(new Color(asleep ? '#7a4634' : '#d97757'));
  CLAUDE.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#' || (c === 'o' && asleep && y === 2)) d.fillRect(new Rect(x * px, y * px, px, px)); }));
  return d.getImage();
}
const put = (to, img) => { const i = to.addImage(img); i.imageSize = img.size; return i; };
const say = (to, text, size, color) => { const t = to.addText(text); t.font = Font.regularMonospacedSystemFont(size); t.textColor = color; t.lineLimit = 1; return t; };

async function load() {
  const fm = FileManager.local(), path = fm.joinPath(fm.documentsDirectory(), 'ping-widget.json');
  try {
    const r = new Request(MAC + '/status'); r.headers = { Authorization: 'Bearer ' + TOKEN }; r.timeoutInterval = 8;
    const d = await r.loadJSON();
    if (!Array.isArray(d.agents)) throw new Error('not paired');
    fm.writeString(path, JSON.stringify(d)); return { ...d, live: true };
  } catch (e) {
    try { return { ...JSON.parse(fm.readString(path)), live: false }; } catch (e2) { return { at: 0, agents: [], live: false }; }
  }
}

function build(d) {
  const w = new ListWidget(), by = (s) => d.agents.filter((a) => a.s === s), wait = by('wait'), busy = by('busy');
  const at = new Date(d.at), time = d.at ? at.getHours() % 12 + ':' + String(at.getMinutes()).padStart(2, '0') : '';
  const foot = d.live ? time : time ? 'Mac offline, ' + time : 'Turn on Tailscale';
  const n = wait.length || busy.length, label = wait.length ? (n === 1 ? 'needs you' : 'need you') : busy.length ? 'working' : 'all quiet';
  w.refreshAfterDate = new Date(Date.now() + 5 * 60000);
  if (lock) {
    if (family === 'accessoryInline') { w.addText((n ? n + ' ' : '') + label); return w; }
    w.addAccessoryWidgetBackground = family === 'accessoryCircular';
    if (family === 'accessoryCircular') { const t = w.addText(String(n)); t.font = Font.boldSystemFont(24); t.centerAlignText(); return w; }
    const t = w.addText((n ? n + ' ' : '') + label); t.font = Font.boldSystemFont(16);
    wait.concat(busy).slice(0, 2).forEach((a) => { const l = w.addText(a.p + ': ' + a.n); l.font = Font.systemFont(12); l.lineLimit = 1; });
    return w;
  }
  const bg = new LinearGradient(); bg.colors = [new Color('#080809'), new Color('#080809'), new Color('#3d0f10')]; bg.locations = [0, 0.55, 1]; bg.startPoint = new Point(0.2, 0); bg.endPoint = new Point(1, 1);
  w.backgroundGradient = bg; w.setPadding(14, 16, 12, 14);
  if (family === 'small') {
    if (n) { put(w, words(String(n), 4.5, INK)); w.addSpacer(6); }
    put(w, words(label, n ? 1.25 : 1.5, wait.length ? HOT : INK)); w.addSpacer();
    const r = w.addStack(); r.bottomAlignContent(); say(r, d.live ? time : 'offline', 10, DIM); r.addSpacer(); put(r, robot(4, !n));
    return w;
  }
  const row = w.addStack(), left = row.addStack(); left.layoutVertically(); left.size = new Size(230, 0); row.addSpacer();
  put(left, words((n ? n + ' ' : '') + label, 1.5, wait.length ? HOT : INK)); left.addSpacer(9);
  const room = family === 'medium' ? 3 : 8, list = [...wait, ...busy, ...by('shell'), ...by('idle')].slice(0, room);
  const does = { wait: 'Needs you', busy: 'Working', shell: 'Background', idle: 'Idle' };
  list.forEach((a, i) => { if (i) left.addSpacer(5); say(left, a.p + ': ' + a.n, 12, INK); say(left, does[a.s], 10, a.s === 'wait' ? HOT : DIM); });
  left.addSpacer(); const right = row.addStack(); right.layoutVertically(); put(right, robot(5, !n)); right.addSpacer(); say(right, foot, 9, DIM);
  return w;
}

const w = build(await load());
if (config.runsInWidget) Script.setWidget(w); else await w.presentMedium();
Script.complete();
