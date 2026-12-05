'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const root = path.resolve(process.env.SCROLLBAR_SITE_ROOT || path.join(__dirname, '..'));
const out = path.resolve(process.env.SCROLLBAR_QA_OUT || path.join(root, 'artifacts/8q9b'));
const fontDir = process.env.DM_SANS_FIXTURE;
assert(fontDir, 'Set DM_SANS_FIXTURE to the QA directory with dm-sans.css, sources.json and font files.');
const fontFiles = JSON.parse(fs.readFileSync(path.join(fontDir, 'sources.json'), 'utf8').replace(/^\uFEFF/, ''));
fs.mkdirSync(out, { recursive: true });

const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
  if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
  const stream = fs.createReadStream(file);
  stream.on('open', () => { res.setHeader('content-type', mime[path.extname(file)] || 'application/octet-stream'); stream.pipe(res); });
  stream.on('error', () => res.writeHead(404).end());
});
const widths = [1199, 1199.25, 1199.5, 1199.9, 1200, 1200.5];
const report = { rows: [], continuity: [], errors: [], limits: [] };

function measure() {
  // innerWidth is an integer even when the media query viewport is fractional.
  let low = 0;
  let high = 3000;
  for (let i = 0; i < 31; i++) {
    const middle = (low + high) / 2;
    if (matchMedia(`(min-width: ${middle}px)`).matches) low = middle;
    else high = middle;
  }
  const header = document.querySelector('[data-site-header]');
  const visible = (el) => el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0;
  const categories = [...header.querySelectorAll('.global-area > summary')].filter(visible);
  const rects = [...categories, ...header.querySelectorAll('.global-brand, .global-menu-toggle, .global-search > summary')]
    .filter(visible).map(el => el.getBoundingClientRect());
  const overlap = rects.some((a, i) => rects.slice(i + 1).some((b) =>
    Math.min(a.right,b.right) - Math.max(a.left,b.left) > 1 && Math.min(a.bottom,b.bottom) - Math.max(a.top,b.top) > 1));
  const doc = document.documentElement;
  const form = header.querySelector('.global-search-form').getBoundingClientRect();
  return {
    css: Math.round(((low + high) / 2) * 10000) / 10000,
    integer: innerWidth,
    compact: matchMedia('(max-width: 1199px), (width < 1200px)').matches,
    desktop: matchMedia('(min-width: 1200px)').matches,
    mobileButton: visible(header.querySelector('.global-menu-toggle')),
    ready: header.hasAttribute('data-navigation-ready'),
    visibleCategories: categories.length,
    rows: new Set(categories.map(el => el.getBoundingClientRect().top)).size,
    overlap,
    overflow: doc.scrollWidth - doc.clientWidth,
    fit: rects.every(r => r.left >= -1 && r.right <= doc.clientWidth + 1),
    formOpen: form.width > 0,
    formFits: form.width === 0 || (form.left >= 0 && form.right <= doc.clientWidth + 1),
    footer: document.querySelectorAll('footer[data-site-footer]').length
  };
}

async function runBrowser(binary, engine, origin) {
  if (!binary || !fs.existsSync(binary)) {
    report.limits.push(engine + ' executable unavailable');
    return;
  }
  const context = await chromium.launchPersistentContext('', {
    executablePath: binary, headless: true, viewport: null,
    ignoreDefaultArgs: ['--hide-scrollbars'],
    args: ['--window-size=1440,900', '--disable-features=OverlayScrollbar']
  });
  const installRoutes = () => context.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith(origin + '/')) return route.continue();
    if (url.startsWith('https://fonts.googleapis.com/') && decodeURIComponent(url).includes('family=DM+Sans:')) {
      return route.fulfill({ path: path.join(fontDir, 'dm-sans.css'), contentType: 'text/css' });
    }
    if (fontFiles[url]) {
      return route.fulfill({ path: path.join(fontDir, fontFiles[url]), contentType: 'font/woff2', headers: { 'access-control-allow-origin': '*' } });
    }
    return route.abort();
  });
  let supportsZoom = false;
  try {
    const settings = context.pages()[0];
    try {
      await settings.goto((engine === 'Edge' ? 'edge' : 'chrome') + '://settings/appearance', { timeout: 8000 });
      supportsZoom = await settings.evaluate(() => typeof window.chrome?.settingsPrivate?.setDefaultZoom === 'function');
    } catch (error) {
      if (engine === 'Chrome') throw error;
    }
    assert(engine !== 'Chrome' || supportsZoom, 'Chrome default zoom is required for fractional viewport measurement.');
    if (!supportsZoom) report.limits.push(engine + ': tested integer widths; browser zoom API unavailable.');
    const zoom = (factor) => supportsZoom
      ? settings.evaluate((value) => new Promise(resolve => chrome.settingsPrivate.setDefaultZoom(value, resolve)), factor)
      : Promise.resolve();
    await installRoutes();
    await zoom(1);
    const normal = await context.newPage();
    await normal.goto(origin + '/index.html');
    const nativeWidth = (await normal.evaluate(measure)).css;
    await normal.close();
    for (const js of [true, false]) for (const target of widths.filter(n => supportsZoom || Number.isInteger(n))) {
      const desktop = target >= 1200;
      const row = { engine, target, js };
      const page = await context.newPage();
      page.setDefaultTimeout(4500);
      const cdp = await context.newCDPSession(page);
      try {
        await zoom(1);
        if (Number.isInteger(target)) await page.setViewportSize({ width: target, height: 850 });
        else await zoom(nativeWidth / target);
        if (!js) await cdp.send('Emulation.setScriptExecutionDisabled', { value: true });
        await cdp.send('DOM.enable');
        await cdp.send('CSS.enable');
        await page.goto(origin + '/asistenti/math-cermat.html');
        await page.evaluate(() => document.fonts.ready);
        row.closed = await page.evaluate(measure);
        const { root } = await cdp.send('DOM.getDocument');
        const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '.global-brand strong' });
        const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
        row.actualFont = fonts.some(f => f.isCustomFont && /DM\s*Sans/i.test(f.familyName) && f.glyphCount > 0);
        const closed = row.closed;
        assert(Math.abs(closed.css - target) < .025, 'Measured CSS width did not match target: ' + closed.css);
        assert(row.actualFont);
        assert.equal(closed.compact, !desktop);
        assert.equal(closed.desktop, desktop);
        assert.equal(closed.ready, js);
        assert.equal(closed.mobileButton, js && !desktop);
        assert.equal(closed.visibleCategories, js && !desktop ? 0 : 6);
        if (desktop) assert.equal(closed.rows, 1);
        assert(!closed.overlap && closed.overflow <= 1 && closed.fit && closed.footer === 1);
        const toggle = page.locator('.global-menu-toggle');
        const category = page.locator('.global-area > summary').nth(1);
        const expanded = category.locator('..');
        if (js && !desktop) {
          await toggle.focus();
          await page.keyboard.press('Enter');
          assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
          await page.keyboard.press('Escape');
          assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
          assert(await toggle.evaluate(el => el === document.activeElement));
          await page.keyboard.press('Enter');
        }
        await category.focus();
        await page.keyboard.press('Enter');
        assert(await expanded.locator('a').first().isVisible());
        await page.keyboard.press('Tab');
        assert(await expanded.locator('a').first().evaluate(el => el === document.activeElement));
        if (js) {
          await page.keyboard.press('Escape');
          assert(await category.evaluate(el => el === document.activeElement));
          assert(!(await expanded.locator('a').first().isVisible()));
          if (!desktop) {
            await page.keyboard.press('Escape');
            assert(await toggle.evaluate(el => el === document.activeElement));
            assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
          }
        } else {
          await category.focus();
          await page.keyboard.press('Enter');
          assert(!(await expanded.locator('a').first().isVisible()));
        }
        const search = page.locator('.global-search > summary');
        const input = page.locator('#global-search-query');
        await search.focus();
        await page.keyboard.press('Enter');
        row.search = await page.evaluate(measure);
        assert(row.search.formOpen && row.search.formFits && !row.search.overlap && row.search.overflow <= 1);
        await page.keyboard.press('Tab');
        assert(await input.evaluate(el => el === document.activeElement));
        if (js) {
          await page.keyboard.press('Escape');
          assert(await search.evaluate(el => el === document.activeElement));
          assert(!(await input.isVisible()));
          await page.keyboard.press('Enter');
        }
        await input.fill('Gemini');
        await input.press('Enter');
        await page.waitForURL(origin + '/ai.html?q=Gemini');
        if (js) {
          assert.equal(await page.locator('[data-query]').inputValue(), 'Gemini');
          assert.match(await page.locator('[data-status]').textContent(), /^[1-9]\d* polož/);
        }
        row.pass = true;
      } catch (error) {
        row.pass = false;
        row.error = error.message;
        report.errors.push(row);
      } finally {
        report.rows.push(row);
        await page.close();
      }
    }
    await zoom(1);
    const p = await context.newPage();
    try {
      for (const width of [390, 1440]) {
        await p.setViewportSize({ width, height: 850 });
        await p.goto(origin + '/ai-workflow.html');
        const workflow = await p.evaluate(() => {
          const hero = document.querySelector('.workflow-hero');
          return { color: getComputedStyle(document.body).backgroundColor, h1: document.querySelectorAll('h1').length,
            topbar: document.querySelectorAll('.workflow-topbar').length, heroHeight: hero.getBoundingClientRect().height,
            heroClear: hero.getBoundingClientRect().top >= document.querySelector('[data-site-header]').getBoundingClientRect().bottom - 1 };
        });
        assert.deepEqual([workflow.color, workflow.h1, workflow.topbar], ['rgb(255, 254, 250)', 1, 0]);
        assert(workflow.heroHeight > 0 && workflow.heroClear);
        await p.goto(origin + '/ai-agenti-mcp.html');
        assert(await p.locator('.workflow-hero h1').isVisible());
        assert.equal(await p.locator('.workflow-topbar').count(), 0);
        report.continuity.push({ engine, width, workflow, articleHero: true });
      }
    } finally { await p.close(); }
  } finally { await context.close(); }
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  await runBrowser(process.env.CHROMIUM_PATH, 'Chrome', origin);
  await runBrowser(process.env.EDGE_PATH, 'Edge', origin);
})().catch(error => report.errors.push({ error: error.stack })).finally(() => {
  fs.writeFileSync(path.join(out, 'fractional-breakpoint.json'), JSON.stringify(report, null, 2) + '\n');
  console.log({ passed: report.rows.filter(r => r.pass).length, continuity: report.continuity.length, limits: report.limits,
    errors: report.errors.map(({ engine, target, js, error, closed }) => ({ engine, target, js, error, closed })) });
  server.close();
  if (report.errors.length) process.exitCode = 1;
});
