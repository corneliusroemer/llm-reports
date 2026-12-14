// Load-time overflow on the pages agents 05/07 flagged, plus controls, at 360/390/412.
const { chromium, DEVICES, measure } = require('./lib');
const urls = process.argv.slice(2).length ? process.argv.slice(2) : [
  'https://pathoplexus.org/group/2080',
  'https://pathoplexus.org/docs/how-to/upload-raw-reads',
  'https://pathoplexus.org/docs/concepts/metadataformat',
  'https://pathoplexus.org/auth/login?returnTo=%2F',
  'https://pathoplexus.org/contact',
  'https://pathoplexus.org/',
  'https://pathoplexus.org/zika/search',
  'https://pathoplexus.org/seq/PP_0081VV4.3',
];
(async () => {
  const b = await chromium.launch();
  for (const url of urls) for (const dev of ['android360', 'iphone13', 'pixel7']) {
    const ctx = await b.newContext(DEVICES[dev]); const p = await ctx.newPage();
    try {
      await p.goto(url, { waitUntil: 'networkidle', timeout: 60000 }); await p.waitForTimeout(1000);
      const m = await measure(p);
      console.log(JSON.stringify({ url, dev, ...m }));
      if (m.over > 0 && dev === 'android360') await p.screenshot({ path: `shots/load-${url.replace(/^https:\/\/[^/]+/, '').replace(/[^a-z0-9]+/gi, '_')}-360.png` });
    } catch (e) { console.log(JSON.stringify({ url, dev, err: String(e).slice(0, 120) })); }
    await ctx.close();
  }
  await b.close();
})();
