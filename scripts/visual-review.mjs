import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
await mkdir('artifacts', { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
});
const results = [];
try {
  for (const width of [360, 390, 768, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(process.env.E2E_URL ?? 'http://localhost:5173');
    await page.getByRole('heading', { name: /Хорошие идеи/ }).waitFor();
    await page.screenshot({
      path: `artifacts/landing-${width}.png`,
      fullPage: true,
    });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    await page
      .getByRole('link', { name: /Создать рабочее пространство/ })
      .click();
    await page.getByLabel('Ваше имя').waitFor();
    await page.screenshot({
      path: `artifacts/register-${width}.png`,
      fullPage: true,
    });
    await page.getByLabel('Ваше имя').fill('Визуальная проверка');
    await page
      .getByLabel('Электронная почта')
      .fill(`visual-${width}-${Date.now()}@example.com`);
    await page.getByLabel('Пароль', { exact: true }).fill('VisualReview123!');
    await page.getByLabel('Повторите пароль').fill('VisualReview123!');
    await page
      .getByRole('button', { name: 'Создать аккаунт', exact: true })
      .click();
    await page.waitForURL(/\/app/);
    await page
      .getByRole('button', { name: 'Новый документ', exact: true })
      .waitFor();
    await page.locator('.skeleton').waitFor({ state: 'hidden' });
    await page.screenshot({
      path: `artifacts/dashboard-${width}.png`,
      fullPage: true,
    });
    const dashboardOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    await page
      .getByRole('button', { name: 'Новый документ', exact: true })
      .click();
    await page.locator('.tiptap').waitFor();
    await page
      .locator('.tiptap')
      .fill(
        'Рабочие заметки команды. Обсудим архитектуру и следующий этап разработки.',
      );
    await page.screenshot({
      path: `artifacts/editor-${width}.png`,
      fullPage: true,
    });
    const editorOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    results.push({
      width,
      overflow,
      dashboardOverflow,
      editorOverflow,
      errors,
    });
    await context.close();
  }
  await writeFile(
    'artifacts/visual-results.json',
    JSON.stringify(results, null, 2),
  );
  console.log(JSON.stringify(results, null, 2));
  if (
    results.some(
      (result) =>
        result.overflow ||
        result.dashboardOverflow ||
        result.editorOverflow ||
        result.errors.length,
    )
  )
    process.exitCode = 1;
} finally {
  await browser.close();
}
