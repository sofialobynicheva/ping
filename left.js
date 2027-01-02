// Leftovers: jobs that run on what is left of the week's Claude limit. The list lives on the Mac (~/leftovers).
(() => {
  const make = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(Boolean)); return e; };
  const clock = (s) => { const d = new Date(s * 1000), n = new Date(), t = d.toTimeString().slice(0, 5); return (d.toDateString() === n.toDateString() ? 'today' : d.toLocaleDateString(undefined, { weekday: 'long' })) + ' at ' + t; };
  let data = null, drawn = '', waiting = false;
  // Links in an answer can be tapped. Everything else stays plain text.
  const text = (s) => make('p', {}, ...String(s).split(/(https:\/\/[^\s<>"]+[^\s<>".,;:)])/).map((x, i) => (i % 2 ? make('a', { href: x, target: '_blank', rel: 'noopener', textContent: x }) : x)));
  const button = (label, what, job, hot) => make('button', { type: 'button', className: hot ? 'lb hot' : 'lb', textContent: label, onclick: () => send({ do: what, job: job.id }) });
  const block = (title, jobs, row) => (jobs.length ? [make('h3', { textContent: title }), ...jobs.map(row)] : []);
  const files = (n) => (n ? `${n} ${n === 1 ? 'file' : 'files'} changed.` : '');
  function draw() {
    const d = data, now = JSON.stringify(d); if (!d || now === drawn) return; drawn = now;
    const u = d.usage, is = (...s) => d.jobs.filter((j) => s.includes(j.status)), from = (j) => make('small', { textContent: j.project || 'Web search' });
    $('lhow').textContent = u ? `${Math.round(100 - u.week)}% left this week` : 'Leftovers'; $('lwhen').textContent = u ? `Resets ${clock(u.resets)}` : 'Checking how much is left...';
    $('lbar').hidden = $('lkey').hidden = !u;
    if (u) {
      const free = Math.max(0, d.cap - u.week);
      $('lbar').firstChild.style.width = u.week + '%'; $('lbar').lastChild.style.left = u.week + '%'; $('lbar').lastChild.style.width = free + '%';
      $('lbar').setAttribute('aria-label', `${Math.round(u.week)}% used, ${Math.round(free)}% free for jobs`);
      $('lkey').firstChild.textContent = `${Math.round(u.week)}% used`; $('lkey').lastChild.textContent = `Last ${100 - d.cap}% kept for you`;
    }
    const place = $('lplace').value; $('lplace').replaceChildren(new Option('No project, just look it up', ''), ...d.projects.map((p) => new Option('In ' + p, p))); $('lplace').value = d.projects.includes(place) ? place : '';
    const soon = d.starts * 1000 <= Date.now(), next = [...is('running'), ...is('queued')];
    $('ljobs').replaceChildren(
      ...block('Ready to look at', is('ready', 'failed'), (j) => make('article', { className: 'lj' }, from(j), make('strong', { textContent: j.name }), text(j.summary),
        j.status === 'ready' && make('p', { textContent: [j.finished ? '' : 'Not finished.', j.tested, files(j.files)].filter(Boolean).join(' ') }),
        make('div', { className: 'lb2' }, ...(j.status === 'failed' ? [button('Try again', 'yes', j, true), button('Remove', 'toss', j)] : j.files && j.project ? [button('Keep', 'keep', j, true), button('Throw away', 'toss', j)] : [button('Done', 'keep', j, true)])))),
      ...block('Up next', next, (j) => {
        const run = j.status === 'running', e = make('article', { className: 'lj now' + (run ? ' busy' : '') });
        e.innerHTML = Crew.draw({ name: j.name, agent: 'claude', status: run ? 'busy' : 'idle' });
        e.append(make('div', {}, make('strong', { textContent: j.name }), make('p', { textContent: run ? 'Working on a copy' : soon ? 'Waiting its turn' : `Starts ${clock(d.starts)}` }))); if (!run) e.append(button('Remove', 'no', j)); return e;
      }),
      ...block('Want these done?', is('suggested'), (j) => make('article', { className: 'lj' }, from(j), make('strong', { textContent: j.name }), text(j.why), make('div', { className: 'lb2' }, button('Yes', 'yes', j, true), button('No', 'no', j)))),
      ...block('Kept today', is('kept'), (j) => make('article', { className: 'lj' }, from(j), make('strong', { textContent: j.name }), make('div', { className: 'lb2' }, button('Undo', 'undo', j)))),
      ...(d.jobs.length ? [] : [make('p', { className: 'none', textContent: 'Nothing on the list. Add something above, or wait for ideas near the end of the week.' })]));
  }
  async function talk(body) {
    mac = (await Store.link()) || null;
    if (!mac) throw new Error('Connect your Mac first.');
    const d = await ask('/leftovers', body && { id: crypto.randomUUID(), ...body }, body ? 30000 : 7000);
    if (!Array.isArray(d.jobs)) throw new Error(d.error === 'Not found.' ? 'Your Mac needs the newest Swarm first.' : d.error);
    data = d; draw(); return d;
  }
  async function send(body) {
    if (waiting) return false;
    waiting = true; $('left').querySelectorAll('button').forEach((b) => { b.disabled = true; });
    let ok = false;
    try { const d = await talk(body); ok = !d.error; $('lnote').textContent = d.error || (['keep', 'undo'].includes(body.do) ? d.ok : ''); } catch (e) { $('lnote').textContent = e.name === 'Error' ? e.message : await why(e); }
    waiting = false; $('left').querySelectorAll('button').forEach((b) => { b.disabled = false; }); return ok;
  }
  async function look(fresh) {
    if (waiting || $('left').hidden || document.hidden) return;
    try { await talk(); if (fresh) await talk({ do: 'fresh' }); if (data && !data.usage) $('lwhen').textContent = "Couldn't check how much is left."; } catch (e) { $('lnote').textContent = e.name === 'Error' ? e.message : await why(e); }
  }
  document.querySelector('[data-to=left]').addEventListener('click', () => { $('lnote').textContent = ''; look(true); });
  $('lidea').addEventListener('input', () => { $('lplace').hidden = !$('lidea').value.trim(); });
  $('ladd').addEventListener('submit', async (e) => { e.preventDefault(); const t = $('lidea').value.trim(); if (t && await send({ do: 'add', text: t, project: $('lplace').value })) { $('lidea').value = ''; $('lplace').hidden = true; $('lidea').blur(); } });
  setInterval(look, 10000); document.addEventListener('visibilitychange', () => look(true));
})();
