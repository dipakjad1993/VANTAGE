import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('demo page meets WCAG 2.2 AA automated checks', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.addInitScript(() => {
    window.localStorage.setItem('vantage-theme', 'light');
    window.localStorage.setItem('vantage-theme:explicit', '1');
  });
  await page.goto('/demo');
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
    .analyze();
  expect(result.violations).toEqual([]);
});
