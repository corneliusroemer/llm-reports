const { chromium, devices } = require('playwright');
const orgs = {
 'https://pathoplexus.org': ['zika','mpox','cchf','ebola-sudan','west-nile','andv','chikungunya','dengue','ebola-bdbv','ebola-zaire','hmpv','marburg','measles','oropouche','rsv-a','rsv-b','yellow-fever'],
 'https://main.loculus.org': ['cchf','cchf-multi-ref','ebola-sudan','enteroviruses','dummy-organism-with-files','not-aligned-organism','west-nile']
};
(async () => {
  const b = await chromium.launch();
  const out = {};
  for (const [site, list] of Object.entries(orgs)) for (const o of list) {
    const ctx = await b.newContext({ ...devices['Pixel 7'] });
    const p = await ctx.newPage();
    try {
      await p.goto(`${site}/${o}/search`, { waitUntil: 'networkidle', timeout: 60000 });
      const seq = await p.evaluate(() => [...new Set([...document.querySelectorAll('a[href*="/seq/"]')].map(a => a.getAttribute('href')))].slice(0,3));
      const groups = await p.evaluate(() => [...new Set([...document.querySelectorAll('a[href*="/group/"]')].map(a => a.getAttribute('href')))].slice(0,2));
      out[site + '/' + o] = { seq, groups };
    } catch (e) { out[site + '/' + o] = { error: String(e).slice(0,200) }; }
    await ctx.close();
  }
  const g = await (async () => { const ctx = await b.newContext({ ...devices['Pixel 7'] }); const p = await ctx.newPage(); await p.goto('https://pathoplexus.org/seqsets', {waitUntil:'networkidle'}); const r = await p.evaluate(() => [...new Set([...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')))].filter(h => /group|seqset/.test(h)).slice(0,5)); await ctx.close(); return r; })();
  out.seqsetsLinks = g;
  console.log(JSON.stringify(out, null, 1));
  await b.close();
})();
