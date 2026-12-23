import { expect, test } from '@playwright/test';
import { assertThisLab } from './identity';

const expected = [
  ['doi:10.1561/0400000042', 'https://doi.org/10.1561/0400000042'],
  ['doi:10.1007/11681878_14', 'https://doi.org/10.1007/11681878_14'],
  ['doi:10.1145/1401890.1401926', 'https://doi.org/10.1145/1401890.1401926'],
  ['doi:10.1145/2382196.2382264', 'https://doi.org/10.1145/2382196.2382264'],
  ['doi:10.1109/sp46214.2022.9833672', 'https://doi.org/10.1109/sp46214.2022.9833672'],
  ['doi:10.48550/arxiv.1808.10410', 'https://doi.org/10.48550/arxiv.1808.10410'],
  ['doi:10.29012/jpc.784', 'https://doi.org/10.29012/jpc.784'],
  ['Official source (no DOI)', 'https://proceedings.mlr.press/v80/balle18a.html'],
] as const;

test('Further reading is visible on initial load outside main in pinned order', async ({ page }) => {
  await assertThisLab(page, '.');
  const section = page.locator('#further-reading');
  await expect(section).toBeVisible();
  await expect(section.getByRole('heading', { name: 'Further reading' })).toBeVisible();
  await expect(page.locator('main #further-reading')).toHaveCount(0);
  const links = section.locator('a');
  await expect(links).toHaveCount(expected.length);
  for (let index = 0; index < expected.length; index += 1) {
    await expect(links.nth(index)).toHaveText(expected[index]![0]);
    await expect(links.nth(index)).toHaveAttribute('href', expected[index]![1]);
  }
});
