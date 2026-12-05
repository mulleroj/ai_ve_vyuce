const { test, expect } = require('@playwright/test');

const baseURL = 'http://127.0.0.1:4173';
const generatorPath = '/gemini-notebook-generator-promptu.html';
const oldName = /NotebookLM/i;
const newName = /Gemini Notebook/;

async function fillRequiredFields(page) {
  await page.getByLabel('Předmět').fill('Přírodopis');
  await page.getByLabel('Ročník nebo typ školy').fill('7. ročník ZŠ');
  await page.getByLabel('Výukové téma').fill('Fotosyntéza');
  await page.getByLabel('Vzdělávací cíl').fill('Žák vysvětlí, proč rostlina potřebuje světlo.');
}

test('generator cards, visible interface and metadata use the current name', async ({ page }) => {
  await page.goto(`${baseURL}/index.html`);
  const cards = page.getByRole('region', { name: 'Praktické generátory' });
  await expect(cards.getByRole('link')).toHaveCount(5);
  await expect(cards).not.toContainText(oldName);

  const card = cards.getByRole('link', { name: /Generátor promptů pro Gemini Notebook/ });
  await expect(card).toHaveAttribute('href', generatorPath);
  await card.click();
  await expect(page).toHaveURL(`${baseURL}${generatorPath}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Generátor promptů pro Gemini Notebook');
  await expect(page).toHaveTitle(newName);
  await expect(page).not.toHaveTitle(oldName);

  for (const selector of ['meta[name="description"]', 'meta[property="og:title"]', 'meta[property="og:description"]']) {
    const metadata = page.locator(selector);
    await expect(metadata).toHaveAttribute('content', newName);
    await expect(metadata).not.toHaveAttribute('content', oldName);
  }

  await expect(page.locator('body')).not.toContainText(oldName, { useInnerText: true });
  const interfaceLabels = await page.locator('[placeholder], [aria-label], [alt], [title]').evaluateAll(elements =>
    elements.flatMap(element => ['placeholder', 'aria-label', 'alt', 'title'].map(name => element.getAttribute(name)))
      .filter(Boolean)
  );
  expect(interfaceLabels.join('\n')).not.toMatch(oldName);
});

test('all ten prompt types use Gemini Notebook and retain distinct instructions', async ({ page }) => {
  await page.goto(`${baseURL}${generatorPath}`);
  await fillRequiredFields(page);

  const type = page.getByLabel('Typ výstupu');
  const options = await type.getByRole('option').evaluateAll(elements =>
    elements.map(option => ({ value: option.value, label: option.textContent.trim() }))
  );
  expect(options.map(option => option.value)).toEqual([
    'summary', 'notes', 'guide', 'questions', 'quiz', 'flashcards', 'worksheet',
    'discussion', 'explanation', 'selfStudy'
  ]);

  const result = page.getByRole('textbox', { name: 'Výsledný prompt' });
  const structures = new Set();
  for (const { value, label } of options) {
    await type.selectOption(value);
    await page.getByRole('button', { name: 'Vytvořit prompt' }).click();

    const prompt = await result.inputValue();
    const guidance = prompt.match(/^Struktura výstupu\n([^\n]+)/m)?.[1];
    expect(prompt, label).toMatch(/^V Gemini Notebooku\b/);
    expect(prompt, label).not.toMatch(oldName);
    expect(prompt, label).toContain(`Typ výstupu: ${label}`);
    expect(prompt, label).toContain('Výukové téma: Fotosyntéza');
    expect(guidance, label).toBeTruthy();
    structures.add(guidance);
    await expect(page.getByRole('status')).toHaveText('Prompt je připravený k úpravě nebo zkopírování.');
  }
  expect(structures.size).toBe(10);
});

test('the generated prompt can still be edited, copied and reset', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL });
  await page.goto(`${baseURL}${generatorPath}`);
  await fillRequiredFields(page);
  await page.getByRole('button', { name: 'Vytvořit prompt' }).click();

  const result = page.getByRole('textbox', { name: 'Výsledný prompt' });
  const editedPrompt = `${await result.inputValue()}\n\nÚprava učitele.`;
  await result.fill(editedPrompt);
  const copy = page.getByRole('button', { name: 'Kopírovat prompt' });
  await copy.click();
  await expect(page.getByRole('status')).toHaveText('Prompt byl zkopírován do schránky.');
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.replace(/\r\n/g, '\n')).toBe(editedPrompt);

  await page.getByRole('button', { name: 'Vymazat formulář' }).click();
  await expect(result).toHaveValue('');
  await expect(copy).toBeDisabled();
  await expect(page.getByRole('status')).toHaveText('Formulář byl vymazán.');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the fallback notice uses current terminology', async ({ page }) => {
    await page.goto(`${baseURL}${generatorPath}`);
    const notice = page.locator('main noscript p');
    await expect(notice).toBeVisible();
    await expect(notice).toContainText('Interaktivní generování promptů vyžaduje JavaScript.');
    await expect(page.locator('body')).not.toContainText(oldName, { useInnerText: true });
  });
});
