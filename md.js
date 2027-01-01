// Turns Claude's Markdown into real elements. Everything goes in as text, never as HTML, so a message can't inject anything.
const Md = (() => {
  const el = (tag, kids, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...(kids || [])); return e; };
  const INLINE = /(`+)([^]*?[^`])\1(?!`)|!?\[([^\]\n]*)\]\(<?([^()\s<>]*(?:\([^()\s]*\)[^()\s<>]*)*)>?(?:\s+"[^"]*")?\)|\*\*([^]+?)\*\*(?!\*)|(?<!\w)__([^]+?)__(?!\w)|~~([^]+?)~~|\*(?![\s*])([^*]*[^*\s])\*(?!\*)|(?<!\w)_(?![\s_])([^_]*[^_\s])_(?!\w)|(https?:\/\/[^\s<>"'`|)\]]*[^\s<>"'`|)\].,;:!?*])|\\([\\`*_{}[\]()#+\-.!|~>])/g;
  const web = (u) => /^https?:\/\//i.test(u);
  const link = (href, kids) => { const a = el('a', kids); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
  const plain = (s) => s.split('\n').flatMap((t, i) => (i ? [document.createElement('br'), t] : [t]));
  function inline(s, deep = 0) {
    const out = []; let at = 0;
    if (deep > 5) return plain(s);
    for (const m of s.matchAll(INLINE)) {
      if (m.index > at) out.push(...plain(s.slice(at, m.index)));
      at = m.index + m[0].length;
      if (m[1]) out.push(el('code', [/^ .*[^ ].* $/.test(m[2]) ? m[2].slice(1, -1) : m[2]]));
      // Links to files on the Mac can't open on a phone, so only their text is shown.
      else if (m[4] !== undefined) out.push(...(web(m[4]) ? [link(m[4], inline(m[3] || m[4], 6))] : inline(m[3] || m[4], deep + 1)));
      else if (m[5] || m[6]) out.push(el('strong', inline(m[5] || m[6], deep + 1)));
      else if (m[7]) out.push(el('del', inline(m[7], deep + 1)));
      else if (m[8] || m[9]) out.push(el('em', inline(m[8] || m[9], deep + 1)));
      else if (m[10]) out.push(link(m[10], [m[10]]));
      else if (m[11]) out.push(m[11]);
      else out.push(m[0]);
    }
    if (at < s.length) out.push(...plain(s.slice(at)));
    return out;
  }
  function cells(row) {
    const out = ['']; let tick = '';
    row = row.trim().replace(/^\|/, '');
    for (let i = 0; i < row.length; i++) {
      if (row[i] === '\\' && row[i + 1] === '|') { out[out.length - 1] += '|'; i++; continue; }
      if (row[i] === '`') { const run = row.slice(i).match(/^`+/)[0]; if (!tick && row.indexOf(run, i + run.length) > 0) tick = run; else if (tick === run) tick = ''; out[out.length - 1] += run; i += run.length - 1; continue; }
      if (row[i] === '|' && !tick) out.push(''); else out[out.length - 1] += row[i];
    }
    if (out.length > 1 && !out[out.length - 1].trim()) out.pop();
    return out.map((c) => c.trim());
  }
  const FENCE = /^(\s*)(`{3,}|~{3,})([^`]*)$/, HEAD = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/, RULE = /^\s*([-*_])(?:\s*\1){2,}\s*$/, QUOTE = /^\s{0,3}>\s?/, ITEM = /^(\s*)([-*+]|\d{1,9}[.)])(\s+|$)/;
  const ALIGN = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;
  const isTable = (ls, i) => i + 1 < ls.length && ls[i].includes('|') && ls[i + 1].includes('-') && ALIGN.test(ls[i + 1]) && cells(ls[i]).length === cells(ls[i + 1]).length;
  const starts = (ls, i) => FENCE.test(ls[i]) || HEAD.test(ls[i]) || RULE.test(ls[i]) || QUOTE.test(ls[i]) || ITEM.test(ls[i]) || isTable(ls, i);
  const pad = (l) => l.match(/^\s*/)[0].length;
  function blocks(ls, deep = 0) {
    const out = [];
    if (deep > 8) return [el('p', plain(ls.join('\n')))];
    for (let i = 0; i < ls.length;) {
      let m;
      if (!ls[i].trim()) { i++; continue; }
      if ((m = ls[i].match(FENCE))) {
        const body = [], end = new RegExp(`^\\s*${m[2][0]}{${m[2].length},}\\s*$`);
        for (i++; i < ls.length && !end.test(ls[i]); i++) body.push(ls[i].slice(Math.min(m[1].length, pad(ls[i]))));
        i++; out.push(el('pre', [el('code', [body.join('\n')])])); continue;
      }
      if ((m = ls[i].match(HEAD))) { out.push(el(m[1].length < 3 ? 'h4' : 'h5', inline(m[2].replace(/^\*\*(.+)\*\*$/, '$1')))); i++; continue; }
      if (RULE.test(ls[i])) { out.push(el('hr')); i++; continue; }
      if (isTable(ls, i)) {
        const head = cells(ls[i]), side = cells(ls[i + 1]).map((c) => (/^:-+:$/.test(c) ? 'mid' : /-:$/.test(c) ? 'end' : ''));
        const tr = (tag, cs) => el('tr', head.map((_, k) => el(tag, inline((cs[k] || '').replace(/<br\s*\/?>/gi, '\n')), side[k])));
        const rows = [];
        for (i += 2; i < ls.length && ls[i].trim() && ls[i].includes('|'); i++) rows.push(tr('td', cells(ls[i])));
        out.push(el('div', [el('table', [el('thead', [tr('th', head)]), el('tbody', rows)])], 'wide')); continue;
      }
      if (QUOTE.test(ls[i])) {
        const body = [];
        for (; i < ls.length && ls[i].trim() && (QUOTE.test(ls[i]) || !starts(ls, i)); i++) body.push(ls[i].replace(QUOTE, ''));
        out.push(el('blockquote', blocks(body, deep + 1))); continue;
      }
      if ((m = ls[i].match(ITEM))) {
        const num = /\d/.test(m[2]), base = m[1].length, list = el(num ? 'ol' : 'ul');
        if (num) list.start = parseInt(m[2], 10);
        while (i < ls.length && (m = ls[i].match(ITEM)) && m[1].length >= base && m[1].length < base + 2 && /\d/.test(m[2]) === num && !RULE.test(ls[i])) {
          const inner = m[0].trimEnd().length + 1, body = [ls[i].slice(m[0].length)];
          for (i++; i < ls.length; i++) {
            if (!ls[i].trim()) { const next = ls.slice(i).find((l) => l.trim()); if (next === undefined || pad(next) < base + 2) break; body.push(''); continue; }
            if (pad(ls[i]) < base + 2 && starts(ls, i)) break;
            if (pad(ls[i]) < base + 2 && !body[body.length - 1].trim()) break;
            body.push(ls[i].slice(Math.min(inner, pad(ls[i]))));
          }
          const box = body[0].match(/^\[([ xX])\]\s+/);
          if (box) body[0] = (box[1] === ' ' ? '☐ ' : '☑ ') + body[0].slice(box[0].length);
          list.append(el('li', blocks(body, deep + 1)));
          // A blank line between items keeps them in the same list.
          let k = i; while (k < ls.length && !ls[k].trim()) k++;
          if (k < ls.length && (m = ls[k].match(ITEM)) && m[1].length >= base && m[1].length < base + 2 && /\d/.test(m[2]) === num) i = k;
        }
        out.push(list); continue;
      }
      const body = [ls[i].trim()];
      for (i++; i < ls.length && ls[i].trim() && !starts(ls, i); i++) body.push(ls[i].trim());
      out.push(el('p', inline(body.join('\n'))));
    }
    return out;
  }
  return { render: (text) => blocks(String(text).replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n')) };
})();
