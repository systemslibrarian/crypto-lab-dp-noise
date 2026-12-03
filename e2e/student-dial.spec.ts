import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 } });

test('the Gaussian dial composes both parameters and redraws payroll on a phone', async ({ page }) => {
  await page.goto('.');
  await page.locator('#dial-mech').selectOption('discrete-gaussian');
  const readout = page.locator('#dial-out');
  const releases = page.locator('#dial-release-out');
  await expect(readout).toContainText('continuous calibration target δ = 1e-5');
  await expect(readout).toContainText('1.035e-5');
  await expect(readout).toContainText('31% false-positive rate and a 31% false-negative rate');
  await expect(readout).toContainText('The dial samples a discrete Gaussian and reports its own δ estimate');
  await page.locator('#dial-release').click();
  await expect(releases.locator('.chip')).toHaveCount(6);
  await expect(releases).toContainText('Basic composition for six releases gives ε = 6.00, δ ≈ 6.207e-5');
  await expect(releases).toContainText('does not quote or charge');
  await page.locator('#dial-query').selectOption('sum-salary', { timeout: 10_000 });
  await expect(releases).toContainText('No answer released yet');
  await expect(readout).toContainText('1.382e-5');
  await expect(readout).toContainText('of the rounded answer');
  await readout.locator('summary').click();
  await expect(readout).toContainText('raw query sensitivity is $250,000, or 50 steps of $5,000');
  await expect(readout).toContainText('conservative sensitivity bound of 51 steps');
  await expect(readout).not.toContainText('ε/51');
  await page.locator('.path__route', { hasText: 'Explore everything' }).click();
  await page.locator('#dial-mean').click();
  await expect(page.locator('#dial-mean-out')).toContainText('ε = 2, δ ≈ 2.416e-5');
  await expect(page.locator('#dial-mean-out')).toContainText('does not charge the session ledger');
  const results = await new AxeBuilder({ page }).include('#dial')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(results.violations).toEqual([]);
});

test('the dial scopes pure-DP accounting and retires evidence after a mechanism change', async ({ page }) => {
  await page.goto('.');
  const releases = page.locator('#dial-release-out');
  await page.locator('#dial-release').click();
  await expect(releases).toContainText('ε = 6.00, δ = 0 by basic composition');
  await page.locator('#dial-mech').selectOption('continuous-laplace');
  await expect(releases).toContainText('No answer released yet');
  await page.locator('#dial-release').click();
  await expect(releases).toContainText('no established DP guarantee');
  await expect(releases).not.toContainText('a single one of them');
});
