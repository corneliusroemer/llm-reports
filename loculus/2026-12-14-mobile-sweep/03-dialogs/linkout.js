// Open the Tools > first link-out on cchf; report whether the data-use modal appears (no choice is made).
const { open, dialogState, docState } = require('./lib.js');
const dev = process.argv[2] || 'android360';
const org = process.argv[3] || 'cchf';
(async () => {
  const { browser, ctx, page } = await open(dev);
  const popups = []; ctx.on('page', p => popups.push(p.url()));
  const dialogs = []; page.on('dialog', d => { dialogs.push(d.message().slice(0, 160)); d.accept(); });
  await page.goto(`https://pathoplexus.org/${org}/search`, { waitUntil: 'networkidle', timeout: 60000 });
  await page.getByRole('button', { name: /^Tools/ }).first().evaluate(el => el.click());
  await page.waitForTimeout(400);
  await page.locator('[role="menu"] button').first().evaluate(el => el.click());
  await page.waitForTimeout(800);
  console.log('dialogs', JSON.stringify(await dialogState(page)).slice(0, 600));
  console.log('browser dialogs', JSON.stringify(dialogs), 'popups', JSON.stringify(popups.map(u => u.slice(0, 80))));
  console.log('doc', JSON.stringify(await docState(page)));
  await page.screenshot({ path: `shots/${dev}-${org}-linkout.png` });
  await browser.close();
})().catch(e => { console.error('ERR', e.message.slice(0, 300)); process.exit(1); });
