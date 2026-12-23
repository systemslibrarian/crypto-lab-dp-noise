import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import answers from '../python/fixtures/answers.json';
import { PYTHON_SOLUTION, PYTHON_STARTER } from './student-challenge';

const kit = (path: string): string => readFileSync(resolve('python', path), 'utf8');

describe('take-home Python kit', () => {
  it('ships the same starter and worked solution as the page', () => {
    expect(kit('starters/adversary.py')).toBe(PYTHON_STARTER);
    expect(kit('solutions/threshold.py')).toBe(PYTHON_SOLUTION);
  });

  it('ships the exact helper file that the page loads into Python', () => {
    const page = readFileSync(resolve('node_modules/crypto-lab-hidden-bit/python/labkit/helpers.py'), 'utf8');
    expect(kit('labkit/helpers.py')).toBe(page);
  });

  it('uses the page game’s refusal texts, time limit and noise cap', () => {
    const game = readFileSync(resolve('src/challenge/dp-noise.ts'), 'utf8');
    const kitGame = kit('labkit/game.py');
    for (const message of ['Call challenge(None).', 'This game allows one challenge(None) call.', 'adversary(oracle) must return the integer 0 or 1.', 'This game is already closed.']) {
      expect(game).toContain(`'${message}'`);
      expect(kitGame).toContain(`"${message}"`);
    }
    const runtime = readFileSync(resolve('node_modules/crypto-lab-hidden-bit/src/student/python/runtime.ts'), 'utf8');
    expect(runtime).toContain('const DEFAULT_TIMEOUT_MS = 4_000;');
    expect(kit('run_game.py')).toContain('TIME_LIMIT = 4.0 ');
    expect(readFileSync(resolve('src/dp/rng.ts'), 'utf8')).toContain('const CAP = 1 << 22;');
    expect(kitGame).toContain('GEOMETRIC_CAP = 1 << 22\n');
  });

  it('lists page-and-kit answer cases that the browser and kit tests both run', () => {
    expect(answers.cases.length).toBeGreaterThanOrEqual(10);
    for (const entry of answers.cases) {
      expect(entry.source.startsWith('def adversary(oracle) -> int:') || entry.source.startsWith('class '), entry.name).toBe(true);
      expect(['complete', 'error']).toContain(entry.outcome);
      if (entry.outcome === 'error') expect(entry.message, entry.name).toBeTruthy();
    }
  });
});
