// Global search for mockup D's dashboard: deals, organizations and contacts.
// Matches anywhere in the name (and email-like contact text), ignores case, updates as you type.
// Keys: "/" focuses, arrows move, Enter opens, Escape closes.

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

function setupGlobalSearch(box) {
  const input = box.querySelector('input');
  const panel = box.querySelector('.results');
  const orgs = [...new Set(DEALS.map((d) => d.org))].map((name) => ({
    name, sub: `${plural(new Set(DEALS.filter((d) => d.org === name).map((d) => d.contact)).size, 'contact')} · ${plural(DEALS.filter((d) => d.org === name && OPEN.includes(d.stage)).length, 'open deal')}`,
  }));
  const contacts = [...new Map(DEALS.map((d) => [d.contact, d.org])).entries()].map(([name, org]) => ({
    name, sub: `${org} · ${name.toLowerCase().replace(' ', '.')}@${org.toLowerCase().replace(/[^a-z]/g, '')}.com`,
  }));
  const deals = DEALS.map((d) => ({ name: d.name, sub: `${d.org} · ${stage(d.stage).name}`, right: money(d.value) }));
  let sel = 0;

  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const hl = (text, q) => {
    const i = text.toLowerCase().indexOf(q);
    return i < 0 ? esc(text) : esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
  };

  function render() {
    const q = input.value.trim().toLowerCase();
    if (!q) { panel.classList.remove('open'); return; }
    const match = (x) => x.name.toLowerCase().includes(q) || x.sub.toLowerCase().includes(q);
    const groups = [
      ['Deals', 'deals', deals.filter(match).slice(0, 4)],
      ['Organizations', 'organizations', orgs.filter(match).slice(0, 3)],
      ['Contacts', 'contacts', contacts.filter(match).slice(0, 3)],
    ].filter((g) => g[2].length);
    const total = groups.reduce((a, g) => a + g[2].length, 0);
    sel = Math.min(sel, Math.max(total - 1, 0));
    let n = 0;
    panel.innerHTML = total
      ? groups.map(([title, ic, items]) => `<div class="g">${title}</div>` + items.map((x) =>
          `<a href="#" class="${n++ === sel ? 'sel' : ''}"><span class="ic">${icon(ic, 15)}</span><span><div>${hl(x.name, q)}</div><div class="s">${hl(x.sub, q)}</div></span><span class="r mono">${x.right || ''}</span></a>`).join('')).join('') +
        `<div class="foot">Enter to open · Esc to close</div>`
      : `<div class="none">Nothing matches “${esc(input.value.trim())}”.</div>`;
    panel.classList.add('open');
  }

  input.addEventListener('input', () => { sel = 0; render(); });
  input.addEventListener('focus', render);
  input.addEventListener('keydown', (e) => {
    const items = panel.querySelectorAll('a');
    if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, items.length - 1); render(); e.preventDefault(); }
    if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); render(); e.preventDefault(); }
    if (e.key === 'Escape') { panel.classList.remove('open'); input.blur(); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== input) { e.preventDefault(); input.focus(); }
  });
  document.addEventListener('click', (e) => { if (!box.contains(e.target)) panel.classList.remove('open'); });
}
