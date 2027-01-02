// The little agents: a body, an outfit, and a prop picked from what the agent is called.
const Crew = (() => {
  const BODY = {
    claude: ['..############..', '..############..', '..##.######.##..', '..##.######.##..', '################', '################', '..############..', '..############..', '...#.#....#.#...', '...#.#....#.#...'],
    antigravity: ['......####......', '.....######.....', '....#.####.#....', '...##.####.##...', '...##########...', '..############..', '..############..', '.#####....#####.', '.####......####.', '.###........###.']
  };
  // Drawn over the body, in the same 16 by 10 squares. s suit, w shirt, r tie.
  const SUIT = {
    claude: ['', '', '', '', '.s............s.', '.ssssswrrwsssss.', '..sssssrrsssss..', '..sssssrrsssss..', '...s.s....s.s...', '...s.s....s.s...'],
    antigravity: ['', '', '', '', '', '..sssswrrwssss..', '..sssssrrsssss..', '.sssss....sssss.', '', '']
  };
  // Each piece: column, row, drawing, on a 22 by 14 sheet with the body at 2, 3. k is a gap that keeps it apart from the body.
  const PROP = {
    laptop: [[5, 8, ['gggggggggg', 'ggggwwgggg', 'gggggggggg', 'gggggggggg']], [4, 12, ['dddddddddddd']]],
    keyboard: [[2, 8, ['dddddddddddddddddd', 'ddwdwdwdwdwdwdwddd', 'dddwdwdwdwdwdwdwdd', 'ddddwwwwwwwwwwdddd', 'dddddddddddddddddd']]],
    envelope: [[14, 5, ['kggggggg', 'kgwgggwg', 'kggwgwgg', 'kgggwggg', 'kggggggg']]],
    clipboard: [[15, 3, ['kk.ggg.', 'kggdddg', 'kgwwwwg', 'kgwddwg', 'kgwwwwg', 'kgwddwg', 'kgggggg']]],
    tools: [[4, 0, ['....gggg....', '..gggwwggg..', 'gggggggggggg']], [18, 3, ['g..g', 'g..g', 'gggg', '.gg.', '.gg.', '.gg.', '.gg.']]],
    brush: [[5, 1, ['..gggggg..', 'gggggggggg']], [18, 2, ['.rr', '.rr', '.gg', '.g.', '.g.', '.g.', '.g.']]],
    headphones: [[2, 1, ['...gggggggggggg...', '..gg..........gg..', '.kg............gk.', 'ggk............kgg', 'ggk............kgg', 'ggk............kgg']]],
    scope: [[4, 8, ['gggggggggggg', 'gddwddddwddg', 'gdwdwddwdwdg', 'gwdddwwdddwg', 'gggggggggggg']]],
    flask: [[16, 3, ['..www.', '...w..', '..w.w.', '.wrrrw', '.wrrrw', '.wwwww']]],
    book: [[4, 8, ['gggggggggggg', 'gwwwwggwwwwg', 'gwddwggwddwg', 'gwwwwggwwwwg', 'gggggggggggg']]],
    paper: [[15, 3, ['kwwwwww', 'kwddddw', 'kwwwwww', 'kwddddw', 'kwwwwww', 'kwddwww', 'kwwwwww']]],
    gift: [[14, 4, ['k.rr.rr.', 'kgggrggg', 'kgggrggg', 'krrrrrrr', 'kgggrggg', 'kgggrggg']]],
    telescope: [[15, 2, ['.....gg', '...gggw', '.ggggg.', 'kgggg..', 'kkgk...']]],
    shield: [[14, 4, ['kkkkkkkk', 'kggggggg', 'kgwwrrrg', 'kgwwrrrg', 'kgrrwwwg', 'kkgrwwgk', '.kkgggk.']]],
    glass: [[15, 1, ['...ggg.', '..g...g', '..g...g', '..g...g', '...ggg.', '.kgg...', '.gg....']]],
    watch: [[14, 3, ['....gg..', 'k.gggggg', 'kgwwrwwg', 'kgwwrwwg', 'kgwwrrwg', 'kgwwwwwg', 'kkgggggk']]],
    pet: [[16, 8, ['g...g', 'ggggg', 'gkgkg', 'ggggg', 'g...g']]],
    bulb: [[17, 2, ['.www.', 'wwwww', 'wwwww', '.www.', '.ggg.', '.ggg.']]],
    phone: [[16, 3, ['kggggg', 'kgdddg', 'kgdddg', 'kgdddg', 'kgdddg', 'kggwgg']]],
    chart: [[14, 3, ['kggggggg', 'kgddddwg', 'kgddwdwg', 'kgwdwdwg', 'kggggggg']]],
  };
  // The first match wins, so the job comes before words like "resume" that also turn up in session names.
  const JOBS = [
    ['suit', /\bceo\b/], ['clipboard', /\b(manager|pm|planner)\b/], ['envelope', /\b(messenger|mail|email)\b/], ['keyboard', /\bkeyboard\b/],
    ['tools', /\b(hardware|hal|pinmap|sensors?|firmware|build)\b/], ['headphones', /\b(audio|sound|music|voice)\b/], ['scope', /\b(dsp|signal|wave)\b/],
    ['flask', /\b(lab|experiments?|research)\b/], ['shield', /\b(redteam|red team|security|guard)\b/], ['watch', /\b(soak|timer|bench)\b/],
    ['glass', /\b(qa|review|reviewer|check|checker|tests?|testing|audit)\b/], ['pet', /\b(creature|pet)\b/], ['gift', /\bgifts?\b/],
    ['telescope', /\b(watch|observatory|monitor|scout|opportunity)\b/], ['bulb', /\b(mind|brain|brainstorm|ideas?)\b/], ['brush', /\b(ui|hud|design|designer|art)\b/],
    ['chart', /\b(dashboard|data|charts?|analytics)\b/], ['phone', /\b(app|iphone|phone|mobile)\b/], ['book', /\b(guide|docs?|teacher|tutor)\b/],
    ['paper', /\b(casestudy|case study|writer|essay|resumes?|notes)\b/]
  ];
  const words = (s) => s.replace(/[-_/]+/g, ' ').replace(/\s+/g, ' ').trim();
  const job = (name) => (JOBS.find(([, re]) => re.test(words(name).toLowerCase())) || ['laptop'])[0];
  const LIT = { w: '#f4f4f5', g: '#8f8f9b', d: '#3c3c45', r: '#ef4423', s: '#50505f', k: '#080809' };
  const DIM = { w: '#6b6b75', g: '#5c5c66', d: '#26262b', r: '#7a7a85', s: '#2c2c33', k: '#080809' };
  function paths(rows, x0, y0, color) {
    const by = {};
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.') by[c] = (by[c] || '') + `M${x0 + x} ${y0 + y}h1v1h-1z`; }));
    return Object.entries(by).map(([c, d]) => `<path fill="${color[c]}" d="${d}"/>`).join('');
  }
  // Its own color only when it needs you, white while it works, grey when idle.
  function draw(a) {
    const who = BODY[a.agent] ? a.agent : 'claude', what = job(a.name), color = a.status === 'idle' ? DIM : LIT;
    const skin = a.status === 'wait' ? { claude: '#d97757', antigravity: '#5b8dff' }[who] : a.status === 'idle' ? '#4b4b54' : '#d4d4dc';
    return `<svg class="bot" viewBox="0 0 22 14" shape-rendering="crispEdges" aria-hidden="true"><g>${paths(BODY[who], 2, 3, { '#': skin })}${what === 'suit' ? paths(SUIT[who], 2, 3, color) : ''}</g><g class="prop">${(PROP[what] || []).map(([x, y, rows]) => paths(rows, x, y, color)).join('')}</g></svg>`;
  }
  // A name that fits a tile: without the project it's already in, or the handoff number.
  function short(a, alone) {
    const project = words(a.project), name = words(a.name), cap = (s) => (/^iphone/i.test(s) ? s : s && s[0].toUpperCase() + s.slice(1));
    const boss = alone ? cap(project) + ' ' : ''; // on its own, a CEO needs its project's name
    if (/\bco ?ceo\b/i.test(name)) return boss + 'Co-CEO';
    if (/\bceo\b/i.test(name)) return boss + 'CEO' + ((name.match(/\bceo (\d+)$/i) || [])[1] ? '\u00a0' + name.match(/\bceo (\d+)$/i)[1] : '');
    const number = (name.match(/\bhandoff (\d+)\b/i) || [])[1];
    let s = name.replace(/\bhandoff \d+\b/gi, '').split(',')[0].replace(/\b(worktree|resume in|continuation)\b/gi, '').replace(/(\S)\s+resume\s*$/i, '$1');
    s = words(s); if (s.toLowerCase().startsWith(project.toLowerCase() + ' ')) s = s.slice(project.length + 1);
    s = s.replace(/^(the|in)\s+/i, '');
    if (!s || (number && s.toLowerCase() === project.toLowerCase())) return number ? 'Handoff ' + number : cap(name);
    if (s === s.toUpperCase() && s.length > 4) s = s.toLowerCase();
    return cap(s.replace(/\b(dsp|vm|qa|ui|hal|ai|pm)\b/gi, (x) => x.toUpperCase()).replace(/\bcasestudy\b/i, 'case study').replace(/\bredteam\b/i, 'red team'));
  }
  return { draw, short, job };
})();
