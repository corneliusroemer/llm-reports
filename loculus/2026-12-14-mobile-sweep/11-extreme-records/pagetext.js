// Usage: node pagetext.js ACC -> prints labels (dt/th/h2/h3 and tab buttons) and the longest text node on /seq/ACC at 390px.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage(); page.setDefaultTimeout(60000);
  const acc = process.argv[2];
  await page.goto(`https://pathoplexus.org/seq/${acc}`, { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(800);
  console.log(JSON.stringify(await page.evaluate(() => ({
    heads: [...document.querySelectorAll('h1,h2,h3,button,[role=tab]')].map(e => e.textContent.trim().slice(0, 40)).filter(Boolean).slice(0, 40),
    labels: [...document.querySelectorAll('th,dt')].map(e => e.textContent.trim().slice(0, 40)).slice(0, 80),
    longest: [...document.querySelectorAll('body *')].filter(e => !e.children.length).map(e => (e.textContent || '').trim()).sort((a, b) => b.length - a.length).slice(0, 2).map(s => ({ len: s.length, head: s.slice(0, 60) })),
    hasStopCodon: document.body.innerText.includes('Stop codon'), bodyLen: document.body.innerText.length,
  })), null, 1));
  await b.close();
})();
