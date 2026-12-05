import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, before, test } from 'node:test';
import { startPreview } from '../scripts/publishing/preview.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(new URL('../scripts/publishing/visual-qa.mjs', import.meta.url));
const { chromium } = require(process.env.R4_PLAYWRIGHT_PACKAGE || 'playwright');
const pilotRoot = process.env.R4_PILOT_PUBLISH;
const existingRoot = process.env.R4_EXISTING_PUBLISH || root;
const reportDir = process.env.R4_NAVIGATION_REPORT;
assert(pilotRoot, 'Set R4_PILOT_PUBLISH to the existing R3 pilot distribution.');
const candidateScript = await readFile(process.env.R4_NAVIGATION_SCRIPT || new URL('../js/article-content-navigation.js', import.meta.url));
const pilots = [
  ['P01', 'ai-novinka-r3-pilot-kontrolni-otazka', 'otazka-k-zduvodneni'],
  ['P02', 'ai-navod-r3-pilot-dukaz-v-textu', 'dukaz'],
  ['P03', 'ai-agenti-r3-pilot-lidske-schvaleni', 'schvaleni']
];
const articles = [
  ['magazín', 'ai-novinka-ai-duvod-premyslet'],
  ['návod', 'ai-navod-chatgpt-zacatek-bezpecne'],
  ['ruční detail', 'ai-agenti-co-je-ai-agent']
];
const widths = [[1440, 1000], [1024, 850], [390, 844]];
const toc = '.article-content-navigation';
const results = [];
let browser;
let pilotPreview;
let existingPreview;

before(async () => {
  if (reportDir) await mkdir(reportDir, { recursive: true });
  pilotPreview = await startPreview({ root: pilotRoot });
  existingPreview = await startPreview({ root: existingRoot });
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  pilotPreview?.close();
  existingPreview?.close();
  if (reportDir) await writeFile(path.join(reportDir, 'navigation-results.json'), JSON.stringify(results, null, 2) + '\n');
});

async function withPage(preview, [width, height], route, useCandidate, run, reducedMotion = 'reduce') {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion });
  try {
    await context.route('**/*', request => {
      const url = new URL(request.request().url());
      if (url.origin !== preview.origin) return request.abort();
      if (useCandidate && url.pathname === '/js/article-content-navigation.js') {
        return request.fulfill({ contentType: 'application/javascript', body: candidateScript });
      }
      return request.continue();
    });
    const page = await context.newPage();
    const response = await page.goto(preview.origin + '/' + route, { waitUntil: 'domcontentloaded' });
    assert.equal(response.status(), 200);
    await page.evaluate(async () => {
      for (const image of document.images) image.loading = 'eager';
      await Promise.all([...document.images].map(img => img.decode().catch(() => {})));
      await document.fonts.ready;
    });
    await run(page);
  } finally {
    await context.close();
  }
}

async function waitForStableState(page, { targetId = null, position = null }) {
  // A sample is only eligible once the native scroll reaches its computed destination.
  // Three extra animation frames allow the scroll and IntersectionObserver callbacks to run.
  await page.evaluate(() => { delete window.r4NavigationSample; });
  try {
    await page.waitForFunction(({ targetId, position }) => {
      const root = document.scrollingElement;
      const scrollY = window.scrollY;
      let target = position;
      if (targetId) {
        const heading = document.getElementById(targetId);
        const margin = parseFloat(getComputedStyle(heading).scrollMarginTop) || 0;
        const padding = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
        if (decodeURIComponent(location.hash.slice(1)) !== targetId) return false;
        target = scrollY + heading.getBoundingClientRect().top - margin - padding;
      }
      const destination = Math.max(0, Math.min(target, root.scrollHeight - root.clientHeight));
      const sample = window.r4NavigationSample ?? { y: null, target: null, frames: 0 };
      sample.frames = sample.y === scrollY && Math.abs(sample.target - destination) < 0.1
        ? sample.frames + 1 : 0;
      sample.y = scrollY;
      sample.target = destination;
      window.r4NavigationSample = sample;
      return Math.abs(scrollY - destination) <= 1 && sample.frames >= 3;
    }, { targetId, position }, { polling: 'raf', timeout: 8000 });
  } finally {
    await page.evaluate(() => { delete window.r4NavigationSample; });
  }
}

async function snapshot(page) {
  return page.evaluate(selector => {
    const nav = document.querySelector(selector);
    const active = [...nav.querySelectorAll('a[aria-current="location"]')].map(a => a.hash);
    const links = [...nav.querySelectorAll('a[href^="#"]')].map(a => {
      const heading = document.getElementById(decodeURIComponent(a.hash.slice(1)));
      return { hash: a.hash, top: heading?.getBoundingClientRect().top };
    });
    const root = document.scrollingElement;
    return {
      hash: location.hash, active, links, y: scrollY, bottom: root.scrollHeight - root.clientHeight,
      manualMarker: Math.min(innerHeight * 0.34, 240),
      width: innerWidth, height: innerHeight, overflow: document.documentElement.scrollWidth > innerWidth,
      navCount: document.querySelectorAll('header[data-site-header] .global-nav').length,
      siteHeaderPosition: getComputedStyle(document.querySelector('[data-site-header]')).position,
      tocPosition: getComputedStyle(nav).position
    };
  }, toc);
}

async function jump(page, fragment, keyboard) {
  const link = page.locator(toc + ' a[href="' + fragment + '"]');
  if (keyboard) { await link.focus(); await page.keyboard.press('Enter'); }
  else await link.click();
  await waitForStableState(page, { targetId: decodeURIComponent(fragment.slice(1)) });
  return snapshot(page);
}

function checkActive(state, fragment) {
  assert.equal(state.hash, fragment);
  assert.deepEqual(state.active, [fragment]);
  assert(!state.overflow);
  assert.equal(state.navCount, 1);
}

for (const [id, route, targetId] of pilots) {
  for (const viewport of widths) {
    test(id + ' / ' + viewport[0] + ' – kapitola po ustálení, ruční posun a sousední kapitoly', { timeout: 30000 }, async () => {
      await withPage(pilotPreview, viewport, route, true, async page => {
        const fragment = '#' + targetId;
        const keyboard = viewport[0] === 390 || (id === 'P03' && viewport[0] === 1440);
        const selected = await jump(page, fragment, keyboard);
        checkActive(selected, fragment);
        const first = selected.links[0];
        const desired = Math.max(0, Math.ceil(selected.y + first.top - selected.manualMarker + 14));
        assert(desired < selected.y - 2, 'The fixture must allow manual movement to its previous chapter.');
        await page.mouse.move(Math.round(viewport[0] * 0.8), Math.round(viewport[1] * 0.75));
        await page.mouse.wheel(0, desired - selected.y);
        await waitForStableState(page, { position: desired });
        const manual = await snapshot(page);
        assert.equal(manual.hash, fragment, 'A manual scroll does not change the fragment.');
        assert.deepEqual(manual.active, [first.hash]);
        const last = selected.links.at(-1);
        const final = await jump(page, last.hash, false);
        checkActive(final, last.hash);
        const penultimate = selected.links.at(-2);
        const adjacent = await jump(page, penultimate.hash, true);
        checkActive(adjacent, penultimate.hash);
        results.push({ id, viewport, keyboard, selected, manual, final, adjacent, pass: true });

        if (reportDir && ((id === 'P03' && viewport[0] === 1440) || (id === 'P01' && viewport[0] === 390))) {
          await page.screenshot({ path: path.join(reportDir, id + '-' + viewport[0] + '-active.png'), fullPage: true, animations: 'disabled' });
        }
      });
    });
  }
}

for (const [id, route] of articles) {
  test('existující článek – ' + id, { timeout: 30000 }, async () => {
    await withPage(existingPreview, [1440, 1000], route, false, async page => {
      const initial = await snapshot(page);
      const fragment = initial.links[1].hash;
      const selected = await jump(page, fragment, false);
      checkActive(selected, fragment);
      assert.equal(selected.tocPosition, 'sticky');
      results.push({ id, route, selected, pass: true });
    }, 'no-preference');
  });
}

test('otevření kotvy přímo v URL a poslední kapitola omezená koncem stránky', { timeout: 30000 }, async () => {
  const route = pilots[2][1];
  await withPage(pilotPreview, [1440, 1000], route + '#cviceni', true, async page => {
    await waitForStableState(page, { targetId: 'cviceni' });
    const selected = await snapshot(page);
    checkActive(selected, '#cviceni');
    const final = selected.links.at(-1);
    assert(Math.abs(selected.bottom - selected.y) <= 1);
    assert(final.top > 25, 'The end of the document prevents normal anchor alignment.');
    results.push({ id: 'přímá kotva na konci dokumentu', route, selected, pass: true });
  });
});
