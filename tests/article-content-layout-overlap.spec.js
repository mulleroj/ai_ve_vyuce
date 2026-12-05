const { test, expect } = require('@playwright/test');

const { pathToFileURL } = require('node:url');
const baseURL = pathToFileURL(`${process.cwd()}${require('node:path').sep}`).href;
const widths = [320, 390, 768, 1024, 1440, 1920];
const articles = [
  'kdyz-ai-jedna-odpovednost-ai-agenta.html',
  'ai-novinka-filozofovani-s-ai-kriticke-mysleni.html',
  'ai-novinka-filozofovani-s-ai-chybejici-role.html',
  'ai-novinka-datovi-agenti-lidske-schvaleni.html'
];

async function assertArticleLayout(page, article, width, label) {
  const geometry = await page.evaluate(() => {
    const rect = element => {
      const { x, y, top, right, bottom, left, width, height } = element.getBoundingClientRect();
      return { x, y, top, right, bottom, left, width, height };
    };
    const main = document.querySelector('main.article-content-layout');
    const toc = main.querySelector('.article-content-navigation');
    const article = main.querySelector('.workflow-article');
    const related = main.querySelector('.workflow-related');
    const series = main.querySelector('.series-navigation');
    const elements = [main, toc, article, related, ...main.querySelectorAll('.workflow-related-card')];
    return {
      innerWidth,
      documentScrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      main: rect(main),
      toc: rect(toc),
      article: rect(article),
      related: rect(related),
      series: series ? rect(series) : null,
      tocPosition: getComputedStyle(toc).position,
      gridColumns: getComputedStyle(main).gridTemplateColumns,
      overflows: elements.map(el => ({
        selector: el.className || el.tagName,
        left: el.getBoundingClientRect().left,
        right: el.getBoundingClientRect().right,
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth
      }))
    };
  });

  expect(geometry.documentScrollWidth, `${article} document overflow at ${label}`).toBeLessThanOrEqual(width + 1);
  expect(geometry.bodyScrollWidth, `${article} body overflow at ${label}`).toBeLessThanOrEqual(width + 1);
  if (width > 960) {
    expect(geometry.article.left, `${article} article should occupy the content column at ${label}`)
      .toBeGreaterThan(geometry.toc.left);
  } else {
    expect(geometry.tocPosition, `${article} TOC should leave sticky positioning at ${label}`).toBe('static');
    expect(geometry.article.top, `${article} article should follow the TOC at ${label}`)
      .toBeGreaterThanOrEqual(geometry.toc.bottom - 1);
  }
  expect(geometry.related.left, `${article} related section must not begin under the TOC at ${label}`)
    .toBeGreaterThanOrEqual(geometry.article.left - 1);
  if (geometry.series) {
    expect(geometry.series.left, `${article} series navigation must not begin under the TOC at ${label}`)
      .toBeGreaterThanOrEqual(geometry.article.left - 1);
  }
  for (const element of geometry.overflows) {
    expect(element.right, `${article} ${element.selector} extends beyond viewport at ${label}`)
      .toBeLessThanOrEqual(width + 1);
    expect(element.scrollWidth, `${article} ${element.selector} has internal horizontal overflow at ${label}`)
      .toBeLessThanOrEqual(element.clientWidth + 1);
  }

  await page.locator('.workflow-related').scrollIntoViewIfNeeded();
  const overlapAtRelatedEnd = await page.evaluate(() => {
    const toc = document.querySelector('.article-content-navigation').getBoundingClientRect();
    const related = document.querySelector('.workflow-related').getBoundingClientRect();
    const overlapX = Math.max(0, Math.min(toc.right, related.right) - Math.max(toc.left, related.left));
    const overlapY = Math.max(0, Math.min(toc.bottom, related.bottom) - Math.max(toc.top, related.top));
    return { overlapX, overlapY, tocPosition: getComputedStyle(document.querySelector('.article-content-navigation')).position };
  });
  expect(overlapAtRelatedEnd.overlapX * overlapAtRelatedEnd.overlapY,
    `${article} sticky TOC overlaps related content at ${label}`).toBe(0);

  const relatedLink = page.locator('.workflow-related-card a').first();
  await expect(relatedLink, `${article} should expose a related-article link at ${label}`).toBeVisible();
  await relatedLink.click({ trial: true });
}

test('article content, series navigation and related cards remain in their columns at requested widths', async ({ page }, testInfo) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.url().startsWith(baseURL) && response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });

  for (const file of articles) {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${baseURL}/${file}`, { waitUntil: 'networkidle' });
      await expect(page.locator('h1')).toBeVisible();
      await expect(page.locator('.article-content-navigation')).toBeVisible();
      await expect(page.locator('.workflow-article .article-content h2').last()).toBeAttached();
      await expect(page.locator('.workflow-related-card').first()).toBeAttached();
      await assertArticleLayout(page, file, width, `${width}px`);

      if (width === 1440) {
        const fs = require('node:fs');
        const path = testInfo.outputPath(file.replace('.html', '-after-related.png'));
        fs.mkdirSync(require('node:path').dirname(path), { recursive: true });
        await page.screenshot({ path, fullPage: false });
      }
    }
  }
  expect(errors, errors.join('\n')).toEqual([]);
});

test('200% zoom effective layouts keep article links visible and usable', async ({ page }) => {
  // Desktop browser zoom halves the CSS layout viewport. These widths model
  // 640px and 1440px displays at 200% zoom (320px and 720px CSS layout widths).
  for (const width of [320, 720]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${baseURL}/kdyz-ai-jedna-odpovednost-ai-agenta.html`, { waitUntil: 'networkidle' });
    const toc = page.locator('.article-content-navigation');
    const related = page.locator('.workflow-related');
    await related.scrollIntoViewIfNeeded();
    const geometry = await page.evaluate(() => ({
      width: innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      toc: document.querySelector('.article-content-navigation').getBoundingClientRect().toJSON(),
      article: document.querySelector('.workflow-article').getBoundingClientRect().toJSON(),
      related: document.querySelector('.workflow-related').getBoundingClientRect().toJSON(),
      tocPosition: getComputedStyle(document.querySelector('.article-content-navigation')).position
    }));
    expect(geometry.scrollWidth, `200% effective width ${width}px overflow`).toBeLessThanOrEqual(width + 1);
    expect(geometry.related.left, `related content under TOC at 200% effective width ${width}px`)
      .toBeGreaterThanOrEqual(geometry.article.left - 1);
    if (width <= 720) expect(geometry.tocPosition).toBe('static');
    const link = related.locator('.workflow-related-card a').first();
    await expect(link).toBeVisible();
    await link.click({ trial: true });
    if (width === 320) {
      await link.focus();
      await expect(link).toBeFocused();
      const href = await link.getAttribute('href');
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(new RegExp(href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    }
  }
});
