// Aggregate data/*.json from mobile-ui-checks.js into per-component counts.
const fs = require('fs');
const dir = process.argv[2];
const rows = {}; const fieldRows = {}; const pairRows = {};
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json'))) {
  for (const pg of JSON.parse(fs.readFileSync(dir + '/' + f))) {
    if (pg.error) continue;
    for (const x of pg.fields) {
      if (x.fontSize >= 16) continue;
      const k = x.hint.replace(/\[aria-label=.*\]/, '') + ' | ' + x.classes.split(' ').filter(c => /text-|font-/.test(c)).join(' ');
      (fieldRows[k] ||= { fs: x.fontSize, pages: new Set(), n: 0, ex: x.label }).pages.add(pg.url + '@' + f.split('-')[0]); fieldRows[k].n++;
    }
    for (const t of pg.targets) {
      if (t.w >= 24 && t.h >= 24) continue;
      const k = t.hint.slice(0, 90) + ' | ' + t.tag;
      (rows[k] ||= { n: 0, small44: 0, pages: new Set(), ex: t.text || t.selector, sz: [] }).pages.add(pg.url); rows[k].n++;
      if (t.w < 44 || t.h < 44) rows[k].small44++;
      rows[k].sz.push(t.w + 'x' + t.h);
    }
    for (const p of pg.pairs) {
      const k = (p.a.hint || '').slice(0, 60) + ' <-> ' + (p.b.hint || '').slice(0, 60) + ' | ' + p.kind;
      (pairRows[k] ||= { n: 0, pages: new Set(), d: p.d }).n++; pairRows[k].pages.add(pg.url);
    }
  }
}
const top = (o, n) => Object.entries(o).sort((a, b) => b[1].n - a[1].n).slice(0, n);
console.log('## fields <16px'); for (const [k, v] of Object.entries(fieldRows)) console.log(v.n, v.fs + 'px', k, '| e.g.', v.ex, '| pages:', [...v.pages].slice(0,4).join(' '));
console.log('## small targets (top 25 components)'); for (const [k, v] of top(rows, 25)) console.log(v.n, '(<44:' + v.small44 + ')', k, '| e.g.', v.ex, '|', [...new Set(v.sz)].slice(0,4).join(' '), '| pages', v.pages.size);
console.log('## near/overlap pairs (top 15)'); for (const [k, v] of top(pairRows, 15)) console.log(v.n, k, '| pages', v.pages.size);
