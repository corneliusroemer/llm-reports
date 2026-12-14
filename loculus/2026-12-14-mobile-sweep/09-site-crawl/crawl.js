// Read-only, link-following mobile overflow crawler.
// Usage: node crawl.js            (runs the whole crawl, writes data/ and shots/ next to this file)
//        node crawl.js --control  (positive control only: must report overflow > 0)
// Requires `require('playwright')` to resolve (true in this container).
// No clicks, no form input. Only same-origin <a href> targets are followed.

const CFG = {
  base: process.env.CRAWL_BASE || 'https://pathoplexus.org', // or CRAWL_BASE=https://main.loculus.org
  capUrls: Number(process.env.CRAWL_CAP || 400),                        // total distinct page keys (path+query) visited or queued
  conc: 2,                             // concurrent pages
  widths: [360, 390],                  // every page
  subsetWidths: [412],                 // extra width for pages with prio <= subsetPrio
  subsetPrio: 1,
  queryVariantsPerPath: 3,             // e.g. /search?filters: keep 3 distinct query strings per path
  seqPerOrg: 3,                        // /seq/<acc> sampled per referring organism
  groupTotal: 10,                      // /group/<id> sampled globally
  externalCheckCap: 150,               // external link targets checked (HEAD/GET) after the crawl
  settleMs: 1000,                      // wait after networkidle (charts, hydration)
  navTimeoutMs: 45000,
  idleTimeoutMs: 15000,                // networkidle wait; on timeout record and continue
  screenshotOverflow: true,
  // Never visited (write, login, personal or download paths). /auth/login is allowed once.
  skipRe: /\/(submission|user|my_sequences|admin|logout|group\/[^/]+\/edit|revise|review|approve|edit|login-failed)(\/|$)|^\/auth\/|\/seq\/[^/]+\/[^/]+\/[^/]+|\.(fa|fasta|tsv|csv|json|txt|zip|gz|zst|xlsx|parquet|ndjson|jsonl|pdf)$/i,
  outDir: process.env.CRAWL_OUT || __dirname,  // CRAWL_OUT=<dir> keeps a second run's data separate
};

const fs = require('fs');
const path = require('path');
const { chromium, devices } = require('playwright');

const origin = new URL(CFG.base).origin;
const OUT = CFG.outDir;
const DATA = path.join(OUT, 'data');
const SHOTS = path.join(OUT, 'shots');
fs.mkdirSync(DATA, { recursive: true });
fs.mkdirSync(SHOTS, { recursive: true });
const logFile = path.join(DATA, 'crawl.log');
const log = (...a) => { const s = `${new Date().toISOString()} ${a.join(' ')}`; console.log(s); fs.appendFileSync(logFile, s + '\n'); };
const tsvCell = (v) => String(v ?? '').replace(/[\t\r\n]+/g, ' ').slice(0, 400);

// ---------- in-page measurement (runs in the browser) ----------
// Layout width is documentElement.clientWidth, not innerWidth: with isMobile emulation
// innerWidth grows to the content width (600 for a 600px div at 390) and hides the overflow.
const MEASURE = () => {
  const de = document.documentElement;
  const iw = de.clientWidth;
  const isClipped = (el) => {
    for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
      const o = getComputedStyle(a).overflowX;
      if (/(auto|scroll|hidden|clip)/.test(o)) return a.tagName.toLowerCase() + (typeof a.className === 'string' && a.className ? '.' + a.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
    }
    return null;
  };
  const over = [];
  for (const el of document.body.querySelectorAll('*')) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    if (r.right <= iw + 0.5) continue;
    over.push({ el, r, cs });
  }
  const set = new Set(over.map((o) => o.el));
  const outer = over.filter((o) => { for (let a = o.el.parentElement; a; a = a.parentElement) if (set.has(a)) return false; return true; });
  const cls = (el) => (typeof el.className === 'string' ? el.className : '').trim().split(/\s+/).slice(0, 4).join('.');
  return {
    innerWidth: iw,
    windowInnerWidth: window.innerWidth,
    scrollWidth: de.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    visualScale: window.visualViewport ? +window.visualViewport.scale.toFixed(3) : null,
    overflowPx: de.scrollWidth - iw,
    overAllCount: over.length,
    outerCount: outer.length,
    unclippedOuter: outer.filter((o) => !isClipped(o.el)).length,
    offenders: outer.slice(0, 8).map(({ el, r, cs }) => ({
      tag: el.tagName.toLowerCase(),
      cls: cls(el).slice(0, 120),
      text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 50),
      right: Math.round(r.right),
      pos: cs.position,
      clippedBy: isClipped(el),
    })),
  };
};

// ---------- URL policy ----------
const seen = new Set();            // accepted keys (queued or visited)
const variants = new Map();        // path -> Set(search)
const seqCount = new Map();        // organism -> count
let groupCount = 0;
let authSeedUsed = false;
let accepted = 0;
const dropped = { cap: 0, policy: 0, query: 0, seqcap: 0, groupcap: 0 };
const dropReasons = new Map();
const queues = [[], [], [], []];   // priority queues 0..3
const meta = new Map();            // key -> {url, prio, ref, org}
const externalSeen = new Map();    // external url -> referring page
const linkRows = [];               // {from, to, kind}
const broken = [];                 // filled in post-crawl

function prioOf(p) {
  if (p === '/' || /^\/(docs|about|news|policy|policies|privacy|terms|imprint|legal|faq|contact|loculus-info|seqsets|api-documentation|seq-?sets)(\/|$)/.test(p)) return 0;
  if (/^\/(browse)(\/|$)/.test(p) || /^\/[^/]+(\/search)?$/.test(p)) return 1;
  if (/^\/(seq|group)\//.test(p)) return 2;
  return 3;
}
const orgOf = (p) => { const s = p.split('/')[1]; return s || 'root'; };

function accept(href, ref, refPath) {
  let u;
  try { u = new URL(href, ref); } catch { return null; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
  u.hash = '';
  if (u.origin !== origin) return { external: u.href };
  let p = u.pathname.replace(/\/+$/, '') || '/';
  const reason = (r) => { dropReasons.set(r, (dropReasons.get(r) || 0) + 1); dropped.policy++; return null; };
  if (/^\/auth\/login/.test(p)) {
    if (authSeedUsed) return reason('auth-once');
    authSeedUsed = true;
  } else if (CFG.skipRe.test(p) || CFG.skipRe.test(p + u.search)) return reason('skip-policy');
  const key = p + u.search;
  if (seen.has(key)) return null;
  // query variants
  if (u.search) {
    const vs = variants.get(p) || new Set();
    if (!vs.has(u.search) && vs.size >= CFG.queryVariantsPerPath) { dropped.query++; return null; }
    vs.add(u.search); variants.set(p, vs);
  }
  const prio = prioOf(p);
  if (/^\/seq\//.test(p)) {
    const org = orgOf(refPath);
    const n = seqCount.get(org) || 0;
    if (n >= CFG.seqPerOrg) { dropped.seqcap++; return null; }
    seqCount.set(org, n + 1);
  }
  if (/^\/group\//.test(p)) {
    if (groupCount >= CFG.groupTotal) { dropped.groupcap++; return null; }
    groupCount++;
  }
  if (accepted >= CFG.capUrls) {
    if (!dropped.capAt) { dropped.capAt = accepted; log(`CAP HIT at ${accepted} accepted URLs (prio ${prio}, ${u.href}); further links dropped`); }
    dropped.cap++; return null;
  }
  seen.add(key);
  accepted++;
  const entry = { url: origin + key, path: p, search: u.search, prio, ref, refPath };
  meta.set(key, entry);
  queues[prio].push(entry);
  return null;
}

function nextJob() {
  for (const q of queues) if (q.length) return q.shift();
  return null;
}

// ---------- page work ----------
const rows = [];        // per URL x width
const consoleRows = []; // console errors, page errors, failed requests, bad responses
const visitedLinks = new Map(); // page url -> [hrefs]
const visitedPages = [];

async function measureAt(browser, entry, width, collectLinks) {
  const dev = devices['Pixel 7'];
  const ctx = await browser.newContext({
    userAgent: dev.userAgent,
    viewport: { width, height: 800 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  const page = await ctx.newPage();
  const rec = { url: entry.url, path: entry.path, prio: entry.prio, width, status: '', finalUrl: '', error: '', idleTimeout: 0 };
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push({ kind: 'console', text: m.text().slice(0, 240) }); });
  page.on('pageerror', (e) => errs.push({ kind: 'pageerror', text: String(e.message || e).slice(0, 240) }));
  page.on('requestfailed', (r) => errs.push({ kind: 'requestfailed', text: `${r.url().slice(0, 200)} ${r.failure() ? r.failure().errorText : ''}` }));
  page.on('response', (r) => { if (r.status() >= 400) errs.push({ kind: 'badresponse', text: `${r.status()} ${r.url().slice(0, 200)}` }); });
  try {
    const resp = await page.goto(entry.url, { waitUntil: 'load', timeout: CFG.navTimeoutMs }).catch((e) => { rec.error = 'goto: ' + String(e.message).slice(0, 160); return null; });
    rec.status = resp ? resp.status() : '';
    rec.finalUrl = page.url();
    await page.waitForLoadState('networkidle', { timeout: CFG.idleTimeoutMs }).catch(() => { rec.idleTimeout = 1; });
    await page.waitForTimeout(CFG.settleMs);
    if (collectLinks) {
      const hrefs = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.href));
      visitedLinks.set(entry.url, hrefs);
    }
    Object.assign(rec, await page.evaluate(MEASURE));
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(400);
    const after = await page.evaluate(MEASURE);
    rec.scrollWidthAfterScroll = after.scrollWidth;
    rec.overflowAfterScroll = after.overflowPx;
    rec.visualScaleAfterScroll = after.visualScale;
    await page.evaluate(() => window.scrollTo(0, 0));
    if (CFG.screenshotOverflow && (rec.overflowPx > 0 || after.overflowPx > 0)) {
      const name = entry.path.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'root';
      const f = `${name}_w${width}.png`;
      await page.screenshot({ path: path.join(SHOTS, f) });
      rec.screenshot = 'shots/' + f;
    }
  } catch (e) { rec.error = String(e.message || e).slice(0, 200); }
  for (const e of errs) consoleRows.push({ url: entry.url, width, ...e });
  rec.consoleErrors = errs.filter((e) => e.kind === 'console' || e.kind === 'pageerror').length;
  rec.failedRequests = errs.filter((e) => e.kind === 'requestfailed').length;
  rec.badResponses = errs.filter((e) => e.kind === 'badresponse').length;
  await ctx.close();
  return rec;
}

function writeRow(r) {
  rows.push(r);
  const cols = ['url', 'prio', 'width', 'status', 'finalUrl', 'innerWidth', 'windowInnerWidth', 'scrollWidth', 'overflowPx', 'visualScale',
    'overflowAfterScroll', 'visualScaleAfterScroll', 'outerCount', 'unclippedOuter', 'consoleErrors', 'failedRequests',
    'badResponses', 'idleTimeout', 'screenshot', 'offenders', 'error'];
  const val = (c) => c === 'offenders' ? tsvCell(JSON.stringify(r.offenders || [])) : tsvCell(r[c]);
  const line = cols.map(val).join('\t');
  if (!fs.existsSync(path.join(DATA, 'results.tsv'))) fs.writeFileSync(path.join(DATA, 'results.tsv'), cols.join('\t') + '\n');
  fs.appendFileSync(path.join(DATA, 'results.tsv'), line + '\n');
}

// ---------- post-crawl link check ----------
async function checkTargets(targets, label) {
  const out = [];
  const queue = [...targets];
  const worker = async () => {
    while (queue.length) {
      const t = queue.shift();
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), 20000);
      let status = '';
      try {
        const r = await fetch(t.url, { method: 'GET', redirect: 'follow', signal: ac.signal, headers: { 'user-agent': 'Mozilla/5.0 (Linux; Android 13) mobile-link-check' } });
        status = r.status;
        try { await r.body?.cancel(); } catch {}
      } catch (e) { status = 'ERR ' + String(e.cause?.code || e.message).slice(0, 40); }
      clearTimeout(timer);
      if (typeof status !== 'number' || status >= 400) out.push({ target: t.url, status, sources: [...t.from].slice(0, 5).join(' ') });
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  log(`link check (${label}): ${targets.length} targets, ${out.length} broken`);
  return out;
}

// ---------- main ----------
async function main() {
  const browser = await chromium.launch();
  if (process.argv.includes('--control')) {
    const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 390, height: 800 } });
    const p = await ctx.newPage();
    await p.setContent('<html><head><meta name="viewport" content="width=device-width"></head><body><div style="width:600px">wide</div></body></html>');
    const m = await p.evaluate(MEASURE);
    log('control', JSON.stringify({ innerWidth: m.innerWidth, scrollWidth: m.scrollWidth, overflowPx: m.overflowPx }));
    await browser.close();
    return;
  }
  fs.writeFileSync(logFile, '');
  for (const f of ['results.tsv']) if (fs.existsSync(path.join(DATA, f))) fs.rmSync(path.join(DATA, f));
  log('crawl start', JSON.stringify({ base: CFG.base, cap: CFG.capUrls, conc: CFG.conc, widths: CFG.widths, subsetWidths: CFG.subsetWidths }));
  accept(CFG.base + '/', CFG.base, '/');
  let active = 0;
  let done = 0;
  const worker = async () => {
    for (;;) {
      const job = nextJob();
      if (!job) { if (active === 0) return; await new Promise((r) => setTimeout(r, 200)); continue; }
      active++;
      const isSubset = job.prio <= CFG.subsetPrio;
      const widths = [...CFG.widths, ...(isSubset ? CFG.subsetWidths : [])];
      let linkSource = true;
      for (const w of widths) {
        // collect links on the first width only (same DOM content at each width)
        const rec = await measureAt(browser, job, w, linkSource && w === widths[0]);
        writeRow(rec);
        log(`${++done} p${job.prio} w${w} ${rec.status} ${job.path}${job.search} scroll=${rec.scrollWidth} inner=${rec.innerWidth} scale=${rec.visualScale} ${rec.error ? 'ERR ' + rec.error.slice(0, 60) : ''}`);
      }
      // enqueue links found on this page
      const hrefs = visitedLinks.get(job.url) || [];
      for (const h of hrefs) {
        const ext = accept(h, job.url, job.path);
        if (ext && ext.external) {
          if (!externalSeen.has(ext.external)) externalSeen.set(ext.external, job.url);
        }
        const target = (() => { try { const u = new URL(h, job.url); u.hash = ''; return u.href; } catch { return null; } })();
        if (target) linkRows.push({ from: job.url, to: target });
      }
      visitedPages.push(job.url);
      active--;
      await new Promise((r) => setTimeout(r, 300));
    }
  };
  await Promise.all(Array.from({ length: CFG.conc }, worker));
  await browser.close();

  // ---- outputs ----
  const pq = queues.map((q) => q.length);
  log(`crawl done: ${visitedPages.length} pages visited, accepted ${accepted}, dropped ${JSON.stringify(dropped)}`);
  log('drop reasons', JSON.stringify(Object.fromEntries(dropReasons)));
  fs.writeFileSync(path.join(DATA, 'pages.tsv'), ['url', 'prio', 'ref'].join('\t') + '\n' +
    [...meta.values()].map((e) => [e.url, e.prio, e.ref].map(tsvCell).join('\t')).join('\n') + '\n');
  fs.writeFileSync(path.join(DATA, 'console.tsv'), ['url', 'width', 'kind', 'text'].join('\t') + '\n' +
    consoleRows.map((c) => [c.url, c.width, c.kind, c.text].map(tsvCell).join('\t')).join('\n') + '\n');
  fs.writeFileSync(path.join(DATA, 'summary.json'), JSON.stringify({ visited: visitedPages.length, accepted, dropped, dropReasons: Object.fromEntries(dropReasons), capAt: dropped.capAt || null, queuedAtEnd: pq, externalSeen: externalSeen.size }, null, 1));

  // broken links: every same-origin target seen on a visited page (including ones not visited), plus external
  const targets = new Map();
  for (const l of linkRows) {
    let u; try { u = new URL(l.to); } catch { continue; }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') continue;
    const k = u.href;
    if (!targets.has(k)) targets.set(k, { url: k, from: new Set() });
    targets.get(k).from.add(l.from);
  }
  const internal = [...targets.values()].filter((t) => t.url.startsWith(origin));
  const external = [...targets.values()].filter((t) => !t.url.startsWith(origin)).slice(0, CFG.externalCheckCap);
  log(`link targets: ${internal.length} internal, ${external.length} external (checked)`);
  const brokenInt = await checkTargets(internal, 'internal');
  const brokenExt = await checkTargets(external, 'external');
  fs.writeFileSync(path.join(DATA, 'broken-links.tsv'), ['scope', 'target', 'status', 'example_sources'].join('\t') + '\n' +
    [...brokenInt.map((b) => ['internal', b.target, b.status, b.sources]), ...brokenExt.map((b) => ['external', b.target, b.status, b.sources])]
      .map((r) => r.map(tsvCell).join('\t')).join('\n') + '\n');
  log('done');
}

main().catch((e) => { log('FATAL', String(e.stack || e)); process.exit(1); });
