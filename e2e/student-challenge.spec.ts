import { expect, test, type Page } from '@playwright/test';
import { scan } from './gate';
import { assertThisLab } from './identity';

const SOLUTION = `def adversary(oracle) -> int:
    view = oracle.challenge(None)
    return 1 if view["release"] >= view["candidates"][1] else 0
`;

async function enter(page: Page): Promise<void> {
  await assertThisLab(page, '#challenge');
  await expect(page.locator('#student-code')).toBeVisible();
}

async function select(page: Page, id: string): Promise<void> {
  await page.locator('#student-exercise').selectOption(id);
  await expect(page.locator('#student-exercise')).toHaveValue(id);
}

async function loadWorked(page: Page): Promise<void> {
  const details = page.locator('#student-worked');
  if (!(await details.evaluate((element: HTMLDetailsElement) => element.open))) {
    await details.locator('> summary').click();
  }
  await page.locator('#student-load-worked').click();
}

async function runBatch(page: Page, trials: number): Promise<number> {
  await page.locator('#student-trials').fill(String(trials));
  await page.locator('#student-run').click();
  await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'complete', { timeout: 180_000 });
  await expect(page.locator('#student-completed')).toHaveText(String(trials));
  return Number(await page.locator('#student-wins').textContent());
}

test.describe.serial('shared Python Challenge', () => {
  test.describe.configure({ timeout: 240_000 });

  test('uses the standard entry, final exhibit, anchor, order and immutable Python pins without eager runtime loading', async ({ page }) => {
    const pythonRequests: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/pyodide/')) pythonRequests.push(request.url());
    });
    await assertThisLab(page, '.');
    const callout = page.locator('.challenge-callout');
    await expect(callout).toHaveText('🎯 Challenge — write your own attack in Python and measure it →');
    await expect(page.locator('.cl-hero + .challenge-callout')).toHaveCount(1);
    await expect(page.locator('main > section').last()).toHaveAttribute('id', 'challenge');
    await callout.locator('a').click();
    await expect(page).toHaveURL(/#challenge$/);
    for (const anchor of ['student-adversary', 'attack-challenge', 'challenge']) {
      await page.goto(`#${anchor}`);
      await expect(page).toHaveURL(/#challenge$/);
      await expect(page.locator('#student-code')).toBeVisible();
    }
    await expect(page.locator('#challenge h2')).toHaveText('Challenge');
    await expect(page.locator('.challenge-kind')).toHaveText('Distinguish');
    await expect(page.locator('.challenge-level')).toHaveText('Intermediate');
    await expect(page.locator('#challenge')).toHaveAttribute('data-runner-release', '2026.12.10.1');
    await expect(page.locator('#challenge')).toHaveAttribute('data-pyodide-version', '314.0.8');
    await expect(page.locator('input[name="student-language"]')).toHaveCount(0);
    await expect(page.locator('#student-code')).toHaveValue(/^def adversary\(oracle\) -> int:/);
    expect(
      await page.locator('[data-challenge-part]').evaluateAll((nodes) =>
        nodes.map((node) => (node as HTMLElement).dataset.challengePart),
      ),
    ).toEqual(['title', 'goal', 'intro', 'reference', 'editor', 'execution', 'results', 'solution', 'share', 'kit']);
    await expect(page.locator('#student-python-kit a')).toHaveAttribute('href', 'dp-noise-python-kit.zip');
    expect(pythonRequests).toEqual([]);
  });

  test('worked threshold distinguisher measures the three independently derived ranges', async ({ page }) => {
    await enter(page);
    await loadWorked(page);
    await expect(page.locator('#student-code')).toHaveValue(SOLUTION);
    const strong = await runBatch(page, 200);
    expect(strong).toBeGreaterThanOrEqual(75);
    expect(strong).toBeLessThanOrEqual(135);

    await select(page, 'epsilon-one');
    await loadWorked(page);
    const middle = await runBatch(page, 200);
    expect(middle).toBeGreaterThanOrEqual(120);
    expect(middle).toBeLessThanOrEqual(170);

    await select(page, 'epsilon-five');
    await loadWorked(page);
    expect(await runBatch(page, 50)).toBeGreaterThanOrEqual(48);
  });

  test('edits retire results, no-op events preserve them, reruns are fresh, and duplicates are ignored', async ({ page }) => {
    await enter(page);
    await select(page, 'epsilon-five');
    await page.locator('#student-code').fill(SOLUTION);
    await page.locator('#student-trials').fill('10');
    await page.locator('#student-run').click();
    await page.locator('#student-run').dispatchEvent('click');
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'complete', { timeout: 180_000 });
    const first = await page.locator('#student-state').getAttribute('data-run-id');
    await expect(page.locator('#student-batches-attempted')).toHaveText('1');
    await page.locator('#student-code').dispatchEvent('input');
    await page.locator('#student-trials').dispatchEvent('input');
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'complete');
    await expect(page.locator('#student-state')).toHaveAttribute('data-run-id', first!);
    await page.locator('#student-run').click();
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'complete', { timeout: 180_000 });
    const second = await page.locator('#student-state').getAttribute('data-run-id');
    expect(second).not.toBe(first);
    await expect(page.locator('#student-batches-attempted')).toHaveText('2');
    await page.locator('#student-code').fill('def adversary(oracle) -> int:\n    return 1\n');
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'retired');
    await expect(page.locator('#student-state')).toContainText('Run again');
    await expect(page.locator('#student-success')).toHaveText('—');
  });

  test('fail-closed errors identify wrong types, oracle refusal, exception, timeout and recovery', async ({ page }) => {
    await enter(page);
    for (const [source, message] of [
      ['def adversary(oracle) -> int:\n    return 2\n', 'must return the number 0 or 1'],
      ['def adversary(oracle) -> int:\n    oracle.challenge(1)\n    return 0\n', 'Call challenge(None)'],
      ['def adversary(oracle) -> int:\n    oracle.challenge(None)\n    oracle.challenge(None)\n    return 0\n', 'one challenge(None) call'],
      ["def adversary(oracle) -> int:\n    raise ValueError('student boom')\n", 'student boom'],
    ] as const) {
      await page.locator('#student-code').fill(source);
      await page.locator('#student-run').click();
      await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'error', { timeout: 180_000 });
      await expect(page.locator('#student-state')).toContainText(message);
      await expect(page.locator('#student-completed')).toHaveText('0');
    }
    await page.locator('#student-code').fill('def adversary(oracle) -> int:\n    while True:\n        pass\n');
    await page.locator('#student-run').click();
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'error', { timeout: 180_000 });
    await expect(page.locator('#student-state')).toContainText('time limit');
    await select(page, 'epsilon-five');
    await page.locator('#student-code').fill(SOLUTION);
    expect(await runBatch(page, 10)).toBeGreaterThanOrEqual(9);
  });

  test('runtime-load failure names the cause, links the kit, and recovers', async ({ page }) => {
    await page.route('**/pyodide/**', (route) => route.fulfill({ status: 404, body: 'gone' }));
    await enter(page);
    await page.locator('#student-code').fill('def adversary(oracle) -> int:\n    return 0\n');
    await page.locator('#student-run').click();
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'error', { timeout: 60_000 });
    await expect(page.locator('#student-state')).toContainText('Python could not be loaded');
    await expect(page.locator('#student-python-fallback a')).toHaveAttribute('href', 'dp-noise-python-kit.zip');
    await page.unroute('**/pyodide/**');
    await select(page, 'epsilon-five');
    await page.locator('#student-code').fill(SOLUTION);
    expect(await runBatch(page, 10)).toBeGreaterThanOrEqual(9);
  });

  test('sharing puts only code in the fragment, refuses oversize code and never auto-runs imports', async ({ page, context }) => {
    await enter(page);
    await select(page, 'epsilon-one');
    const source = 'def adversary(oracle) -> int:\n    return 1  # shared\n';
    await page.locator('#student-code').fill(source);
    await page.locator('#student-share').click();
    const link = await page.locator('#student-share-link').inputValue();
    const url = new URL(link);
    expect(url.search).toBe('');
    expect(url.hash.startsWith('#share=')).toBe(true);
    const second = await context.newPage();
    const requests: string[] = [];
    second.on('request', (request) => requests.push(request.url()));
    await second.goto(link);
    await expect(second.locator('#student-code')).toHaveValue(source);
    await expect(second.locator('#student-exercise')).toHaveValue('epsilon-one');
    await expect(second.locator('#student-share-status')).toContainText('It has not been run');
    await expect(second.locator('#student-attempted')).toHaveText('0');
    expect(requests.some((request) => request.includes('share='))).toBe(false);
    expect(requests.some((request) => request.includes('/pyodide/'))).toBe(false);

    await page.locator('#student-code').fill(`# ${'x'.repeat(9000)}\ndef adversary(oracle) -> int:\n    return 0\n`);
    await page.locator('#student-share').click();
    await expect(page.locator('#student-share-status')).toContainText('too long to share as a link');
  });

  test('Challenge result and error pass the production accessibility gate', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enter(page);
    await select(page, 'epsilon-five');
    await page.locator('#student-code').fill(SOLUTION);
    expect(await runBatch(page, 10)).toBeGreaterThanOrEqual(9);
    await page.evaluate(() => window.scrollTo(0, 0));
    await scan(page, 'Challenge complete');
    await page.locator('#student-code').fill('def adversary(oracle) -> int:\n    return 2\n');
    await page.locator('#student-run').click();
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'error', { timeout: 180_000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await scan(page, 'Challenge error');
  });
});
