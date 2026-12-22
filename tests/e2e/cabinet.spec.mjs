// Сквозные проверки в реальном браузере. Запуск: npm run test:e2e
// Против опубликованного сайта: BASE_URL=https://mihan2007.github.io/buyer-cabinet/ npm run test:e2e
import { test, expect } from '@playwright/test';

test('счёт скачивается и это настоящий PDF', async ({ page }) => {
  await page.goto('./');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#download-invoice')]);
  expect(download.suggestedFilename()).toBe('invoice-demo.pdf');
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const c of stream) chunks.push(c);
  expect(Buffer.concat(chunks).subarray(0, 5).toString()).toBe('%PDF-');
});

test('состояние по умолчанию: 9 из 10, итог из задания, позиция 10 ожидает подбора', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.totals__value')).toHaveText('131 786,00 ₽');
  await expect(page.locator('.row--pending')).toHaveCount(1);
  await expect(page.locator('.row--pending')).toContainText('Ожидает подбора');
  await expect(page.locator('tbody tr')).toHaveCount(10);
});

test('переключатель меняет состояние, URL и историю браузера', async ({ page }) => {
  await page.goto('./');
  await page.click('[data-state="ready"]');
  await expect(page).toHaveURL(/state=ready/);
  await expect(page.locator('.totals__value')).toHaveText('138 346,00 ₽');
  await page.click('[data-state="received"]');
  await expect(page.locator('.totals__value')).toHaveText('—');
  await expect(page.locator('#download-invoice')).toHaveCount(0);
  await page.goBack();
  await expect(page.locator('.totals__value')).toHaveText('138 346,00 ₽');
});

test('прямая ссылка на состояние и неизвестное состояние', async ({ page }) => {
  await page.goto('./?state=shipping');
  await expect(page.locator('.badge--status')).toContainText('Передана в отгрузку');
  await expect(page.locator('.badge--ok')).toContainText('Оплачен');
  await page.goto('./?state=bogus');
  await expect(page.locator('.badge--status')).toContainText('Предложение готово частично');
});

test('страница читается без JavaScript (предрендер)', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page.locator('body')).toContainText('853933');
  await expect(page.locator('body')).toContainText('131 786,00 ₽');
  await expect(page.locator('a[download]')).toHaveAttribute('href', 'assets/invoice-demo.pdf');
  await ctx.close();
});

for (const width of [320, 390, 768, 1280]) {
  test(`нет горизонтальной прокрутки на ширине ${width}px во всех состояниях`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const state of ['received', 'matching', 'partial', 'ready', 'shipping']) {
      await page.goto(`./?state=${state}`);
      await page.waitForSelector('.table');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow, state).toBeLessThanOrEqual(0);
    }
  });
}

test('в консоли нет ошибок', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('./');
  await page.click('[data-state="ready"]');
  expect(errors).toEqual([]);
});

test('клик по переключателю до загрузки данных не теряется (регресс: гонка предрендера)', async ({ page }) => {
  // Искусственно замедляем JSON: кнопки предрендера видны сразу, а данных ещё нет.
  await page.route('**/data/*.json', async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  await page.goto('./');
  await page.click('[data-state="ready"]'); // кликаем раньше, чем придут данные
  await expect(page).toHaveURL(/state=ready/);
  await expect(page.locator('.totals__value')).toHaveText('138 346,00 ₽', { timeout: 8000 });
});

test('телефон: кнопки переключателя и счёта достаточно большие для касания (≥44px)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./');
  await page.waitForSelector('.table');
  const heights = await page.evaluate(() =>
    [...document.querySelectorAll('.seg__btn, #download-invoice')].map((e) => Math.round(e.getBoundingClientRect().height)));
  expect(heights.length).toBe(6);
  for (const h of heights) expect(h).toBeGreaterThanOrEqual(44);
});
