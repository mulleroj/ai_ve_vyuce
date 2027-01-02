import { createRequire } from 'node:module';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { routeFor, startPreview } from './preview.mjs';
import { inspectText } from './contrast-probe.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const [site, report, selectedRoute] = process.argv.slice(2);
if (!site || !report) throw new Error('Použití: node scripts/publishing/visual-qa.mjs <publish> <výstup QA> [veřejná cesta]');
const root = path.resolve(site);
const out = path.resolve(report);
const sizes = [[1440, 1000], [1024, 850], [390, 844]];
const cfg = JSON.parse(await readFile(new URL('./visual-policy.json', import.meta.url), 'utf8'));

async function publicRoutes(folder) {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const files = entries.filter(entry => entry.isFile() && entry.name.endsWith('.html'))
    .map(entry => path.relative(folder, path.join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
    .filter(name => !/^google[a-f0-9]+\.html$|^(?:docs|tests|templates)\//i.test(name));
  const sitemap = await readFile(path.join(folder, 'sitemap.xml'), 'utf8');
  const listed = [...sitemap.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map(entry => new URL(entry[1]).pathname);
  return [...new Set([...files.map(routeFor), ...listed])].sort();
}


function inspectSurfaces() {
  const colorData = css => css.match(/^rgba?\(([^)]+)\)$/)?.[1].split(',').map(Number);
  const compose = (front, back) => front.slice(0, 3).map((value, i) => value * (front[3] ?? 1) + back[i] * (1 - (front[3] ?? 1)));
  const luminance = rgb => rgb.slice(0, 3).reduce((sum, value, i) => {
    const channel = value / 255;
    return sum + [0.2126, 0.7152, 0.0722][i] *
      (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  }, 0);
  function detail(value) {
    if (!value) return null;
    const style = getComputedStyle(value);
    const chain = [];
    for (let node = value; node; node = node.parentElement) {
      chain.push(colorData(getComputedStyle(node).backgroundColor) || [0, 0, 0, 0]);
    }
    const actual = chain.reverse().reduce((back, front) => compose(front, back), [255, 255, 255]);
    const foreground = colorData(style.color) || [0, 0, 0];
    const lightness = luminance(actual), text = luminance(compose(foreground, actual));
    const ratio = (Math.max(lightness, text) + .05) / (Math.min(lightness, text) + .05);
    const rect = value.getBoundingClientRect();
    return {
      element: value.localName + [...value.classList].map(name => '.' + name).join(''),
      background: style.backgroundColor, image: style.backgroundImage, effective: actual.map(Math.round),
      luminance: +lightness.toFixed(3), ink: style.color, ratio: +ratio.toFixed(2), box: [rect.width, rect.height, rect.top],
      border: style.borderTopColor, family: style.fontFamily, weight: style.fontWeight,
    };
  }
  const first = (selectors) => selectors.map(selector => document.querySelector(selector)).find(Boolean);
  const main = first(['main', '[role=main]', '.workflow-main']);
  const hero = first(['.workflow-shell', '.catalog-hero', '.magazine-hero', '.ga-hero', '.guide-hero', '.page-hero',
    '.hero', '.philosophy-series-hero', '.weekly-archive-hero', '.subject-hero']);
  const captionRule = 'body.ai-agent-light-page.light-background-pilot.workflow-page .workflow-article .article-figure figcaption';
  return {
    body: detail(document.body), html: detail(document.documentElement), main: detail(main),
    hero: detail(hero), heroLayers: hero ? ['::before', '::after'].map(pseudo => {
      const style = getComputedStyle(hero, pseudo);
      return style.content === 'none' || style.display === 'none' ? null : [pseudo, style.backgroundColor, style.backgroundImage];
    }) : [],
    card: detail(first(['.product-callout', '.workflow-news-panel', '.article-card', '.workflow-related-card'])),
    footer: detail(document.querySelector('footer')),
    scrollbar: getComputedStyle(document.documentElement).scrollbarColor,
    overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth,
    captions: [...document.querySelectorAll(captionRule)].map(caption => ({
      ...detail(caption), text: caption.innerText.trim(), rendered: Boolean(caption.getClientRects().length),
    })),
    links: [...new Set([...document.querySelectorAll('a[href]')].map(a => a.href))],
    css: [...document.querySelectorAll('link[rel=stylesheet]')].map(link => new URL(link.href).pathname),
    heading: document.querySelector('h1')?.innerText,
    canonical: document.querySelector('link[rel=canonical]')?.href,
    promptCopy: [...document.querySelectorAll('.article-prompt button,.copy-btn,[data-copy-prompt]')]
      .filter(button => button.getClientRects().length).length,
  };
}


function anomalies(route, observation) {
  const issues = [];
  if (observation.status !== 200 || !observation.body || !observation.text) {
    return [{ code: 'unavailable', information: observation.error || observation.status }];
  }
  const legacy = /rgb\(10, 15, 30\)|rgb\(13, 27, 64\)|rgb\(10, 22, 40\)/;
  for (const region of ['body', 'html', 'main', 'hero']) {
    const mark = observation[region];
    if (!mark) continue;
    const large = region !== 'hero' || (mark.box[1] > 170 && mark.box[2] < 280);
    const exception = cfg.exceptions[route];
    if (exception?.region === region && mark.element.includes(exception.selector) &&
      mark.background === exception.color) continue;
    const layers = region === 'hero' ? observation.heroLayers.flat().filter(Boolean).join(' ') : '';
    if (large && (mark.luminance < .20 || legacy.test(mark.image) || legacy.test(layers))) {
      issues.push({ code: 'dark', element: region, information: mark });
    }
  }
  for (const item of observation.text.findings) issues.push({ code: 'contrast', ...item });
  if (observation.overflow > 1) issues.push({ code: 'overflow', information: observation.overflow });
  for (const error of observation.errors) issues.push({ code: 'console', information: error });
  for (const error of observation.assets) issues.push({ code: 'asset', information: error });
  return issues;
}


async function interaction(page, preview, route, info) {
  const results = [];
  async function check(name, run) {
    try { results.push({ name, pass: await run() === true }); } catch (error) {
      results.push({ name, pass: false, error: error.message.split('\n')[0] });
    }
  }
  if (route === '/claude-pro-ucitele') {
    const toggle = page.locator('.global-menu-toggle');
    await check('Nástroje a asistenti a klávesnicové zavření', async () => {
      if (await toggle.isVisible()) {
        await toggle.focus();
        await toggle.press('Enter');
        if (await toggle.getAttribute('aria-expanded') !== 'true') return false;
      }
      const area = page.locator('.global-area').filter({ hasText: 'Nástroje a asistenti' });
      await area.locator('summary').press('Enter');
      if (!(await area.locator('a[href="gemini-notebook.html"]').isVisible())) return false;
      await page.keyboard.press('Escape');
      return !(await area.locator('a[href="gemini-notebook.html"]').isVisible());
    });
    await check('Odkazy na články a externí tlačítko', async () => {
      const urls = await page.locator('.claude-articles-grid h3 a').evaluateAll(nodes => nodes.map(a => a.href));
      const required = ['ai-workflow.html', 'ai-navod-7-univerzalnich-promptu.html'];
      const destinations = await Promise.all(urls.map(url => fetch(url)));
      const external = page.locator('a[href="https://claude.ai"]');
      return urls.length === 2 && urls.every((url, i) => url.endsWith('/' + required[i])) &&
        destinations.every(response => response.status === 200) && await external.isVisible() &&
        await external.getAttribute('rel') === 'noopener noreferrer';
    });
  }
  if (info.promptCopy) {
    await check('Kopírování promptu', async () => {
      const button = page.locator('.article-prompt button,.copy-btn,[data-copy-prompt]').filter({ visible: true }).first();
      await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: preview.origin });
      await page.evaluate(() => navigator.clipboard.writeText(''));
      await button.click({ timeout: 4000 });
      const value = await page.evaluate(async () => {
        for (let i = 0; i < 15; i++) {
          const value = await navigator.clipboard.readText();
          if (value) return value;
          await new Promise(resolve => setTimeout(resolve, 50));
        }
        return '';
      });
      return value.trim().length > 20;
    });
  }
  return results;
}



const slug = route => route === '/' ? 'index' : route.slice(1).replaceAll('/', '--').replace(/[^a-z0-9_-]/gi, '_');

async function screenshot(page, file) {
  const output = path.join(out, 'screenshoty', file + '.jpg');
  await page.screenshot({ path: output, type: 'jpeg', quality: 81, animations: 'disabled', timeout: 8000 });
  return path.relative(out, output).replaceAll('\\', '/');
}

async function capture(browser, preview, route, width, height) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
  const url = preview.origin + route;
  const errors = new Set(), assets = new Set();
  page.on('pageerror', error => errors.add(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) errors.add(message.text());
  });
  page.on('response', response => {
    if (new URL(response.url()).origin === preview.origin && response.status() >= 400 && response.request().resourceType() !== 'document') {
      assets.add(new URL(response.url()).pathname + ' ' + response.status());
    }
  });
  const target = slug(route) + '-' + width;
  let observation;
  let screenshotError;
  try {
    const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    const status = response?.status();
    if (status === 200) {
      await page.evaluate(() => Promise.race([document.fonts.ready, new Promise(done => setTimeout(done, 1000))]));
      observation = await page.evaluate(inspectSurfaces);
      observation.text = await page.evaluate(inspectText);
      observation.interactions = (route === '/claude-pro-ucitele' || observation.captions.some(caption => caption.rendered))
        ? await interaction(page, preview, route, observation) : [];
    } else {
      observation = {};
    }
    observation.status = status;
  } catch (error) {
    observation = { status: 0, error: error.message.split('\n')[0] };
  }
  observation.errors = [...errors].sort();
  observation.assets = [...assets].sort();
  try {
    const issues = anomalies(route, observation);
    const functional = (observation.interactions || []).filter(result => !result.pass);
    const expected = cfg.exceptions[route];
    if (expected && (observation[expected.region]?.background !== expected.color ||
      !observation[expected.region]?.element.includes(expected.selector))) {
      issues.push({ code: 'exception', element: expected.selector,
        information: { expected, observed: observation[expected.region] } });
    }
    let image;
    const components = {};
    if (issues.length || functional.length) {
      image = await screenshot(page, target).catch(error => { screenshotError = error.message.split('\n')[0]; });
      for (const [index, issue] of issues.filter(issue => issue.code === 'contrast').entries()) {
        const element = page.locator(issue.element).filter({ visible: true }).first();
        const file = 'screenshoty/' + target + '-prvek-' + (index + 1) + '.jpg';
        try {
          await element.screenshot({ path: path.join(out, file), quality: 85, animations: 'disabled', timeout: 3500 });
          components[issue.element] = file;
        } catch { components[issue.element] = image; }
      }
    }
    return { route, url, width, height, issues, functional, screenshot: image, components, screenshotError, observation };
  } finally {
    await page.close();
  }
}

await mkdir(path.join(out, 'screenshoty'), { recursive: true });
const discovered = await publicRoutes(root);
const routes = selectedRoute ? discovered.filter(route => route === selectedRoute) : discovered;
if (!routes.length) throw new Error('V distribuci nebyly nalezeny zadané veřejné stránky.');
if (!selectedRoute && Object.keys(cfg.exceptions).some(route => !routes.includes(route))) {
  throw new Error('Schválená stránka s výjimkou v distribuci chybí.');
}
const browser = await chromium.launch();
let preview;
const views = [];
const work = routes.flatMap(route => sizes.map(([width, height]) => ({ route, width, height })));
try {
  preview = await startPreview({ root });
  let current = 0;
  let complete = 0;
  await Promise.all(Array.from({ length: 7 }, async () => {
    while (current < work.length) {
      const index = current++;
      const { route, width, height } = work[index];
      views[index] = await capture(browser, preview, route, width, height);
      if (++complete % 39 === 0) console.log(complete + ' / ' + work.length);
    }
  }));
} finally {
  await browser.close();
  preview?.close();
}
const failures = views.filter(view => view.issues.length || view.functional.length);
const failingRoutes = new Set(failures.map(view => view.route));
const exceptions = routes.filter(route => cfg.exceptions[route] && !failingRoutes.has(route));
const summary = {
  browser: browser.version(), pages: routes.length, views: views.length,
  pass: routes.length - failingRoutes.size - exceptions.length, exception: exceptions.length,
  dark: new Set(views.filter(view => view.issues.some(issue => issue.code === 'dark')).map(view => view.route)).size,
  contrast: views.flatMap(view => view.issues).filter(issue => issue.code === 'contrast').length,
  failedViews: failures.length,
};
await writeFile(path.join(out, 'VISUAL-REGRESSION-RESULTS.json'),
  JSON.stringify({ summary, exceptions, failures, views }, null, 2) + '\n');
console.log(JSON.stringify(summary));
if (failures.length) process.exitCode = 1;
