import { describe, expect, it } from 'vitest';
import fixtures from '../../python/fixtures/vectors.json';
import {
  buildChallengeView,
  createDpNoiseChallenge,
  DP_NOISE_MODES,
  platformFromRng,
  theoreticalSuccess,
  type DpNoiseMode,
} from './dp-noise';
import { seededRng } from '../dp/rng';

describe('DP Noise Challenge contract', () => {
  it('independently reproduces every shared browser/Python fixture', () => {
    for (const fixture of fixtures) {
      expect(buildChallengeView(fixture.mode as DpNoiseMode, fixture.bit as 0 | 1, fixture.noise), fixture.name)
        .toEqual(fixture.view);
    }
  });

  it('pins the independently derived ideal success rates', () => {
    expect(theoreticalSuccess('epsilon-tenth')).toBeCloseTo(0.5249791875, 10);
    expect(theoreticalSuccess('epsilon-one')).toBeCloseTo(0.7310585786, 10);
    expect(theoreticalSuccess('epsilon-five')).toBeCloseTo(0.9933071491, 10);
  });

  it('keeps hidden bits fair and samples fresh noise through the platform', async () => {
    for (const mode of DP_NOISE_MODES) {
      for (const bit of [0, 1] as const) {
        const game = createDpNoiseChallenge(mode, { randomBit: () => bit, sampleNoise: () => -2 });
        const view = await game.oracles.challenge(null);
        expect(view).toEqual(buildChallengeView(mode, bit, -2));
        expect((await game.finish(bit)).won).toBe(true);
      }
    }
  });

  it('the authoritative sampler reaches the derived solution rates and the fair-bit control stays at chance', async () => {
    const expected: Record<DpNoiseMode, number> = {
      'epsilon-tenth': 0.5249791875,
      'epsilon-one': 0.7310585786,
      'epsilon-five': 0.9933071491,
    };
    for (const [index, mode] of DP_NOISE_MODES.entries()) {
      const trials = 5_000;
      const platform = platformFromRng(seededRng(950 + index));
      let thresholdWins = 0;
      let zeroWins = 0;
      for (let trial = 0; trial < trials; trial += 1) {
        const threshold = createDpNoiseChallenge(mode, platform);
        const view = await threshold.oracles.challenge(null) as unknown as { release: number };
        thresholdWins += Number((await threshold.finish(view.release >= 6 ? 1 : 0)).won);
        const control = createDpNoiseChallenge(mode, platform);
        zeroWins += Number((await control.finish(0)).won);
      }
      expect(thresholdWins / trials, mode).toBeCloseTo(expected[mode], 1);
      expect(zeroWins / trials, `${mode} constant control`).toBeCloseTo(0.5, 1);
    }
  });

  it('is one-shot, immutable, typed and fail-closed', async () => {
    const malformed = createDpNoiseChallenge('epsilon-one', { randomBit: () => 0, sampleNoise: () => 0 });
    await expect(malformed.oracles.challenge(0)).rejects.toThrow(/challenge\(None\)/);
    await expect(malformed.oracles.challenge(null)).rejects.toThrow(/challenge\(None\)/);

    const repeated = createDpNoiseChallenge('epsilon-one', { randomBit: () => 1, sampleNoise: () => 0 });
    const first = await repeated.oracles.challenge(null) as { release: number; candidates: number[] };
    first.candidates[0] = 99;
    expect(first.release).toBe(6);
    await expect(repeated.oracles.challenge(null)).rejects.toThrow(/one challenge/);

    for (const answer of [true, false, -1, 2, '0', null]) {
      const invalid = createDpNoiseChallenge('epsilon-five', { randomBit: () => 0, sampleNoise: () => 0 });
      expect(() => invalid.parseResult(answer)).toThrow(/integer 0 or 1/);
    }
  });

  it('a caught oracle error, a finished game and a disposed game refuse every later call', async () => {
    const caught = createDpNoiseChallenge('epsilon-five', { randomBit: () => 1, sampleNoise: () => 0 });
    await expect(caught.oracles.challenge('x')).rejects.toThrow('Call challenge(None).');
    expect(() => caught.finish(1)).toThrow('Call challenge(None).');

    const twice = createDpNoiseChallenge('epsilon-five', { randomBit: () => 1, sampleNoise: () => 0 });
    await twice.oracles.challenge(null);
    await expect(twice.oracles.challenge(null)).rejects.toThrow('This game allows one challenge(None) call.');
    expect(() => twice.finish(1)).toThrow('This game allows one challenge(None) call.');

    const finished = createDpNoiseChallenge('epsilon-five', { randomBit: () => 0, sampleNoise: () => 0 });
    expect((await finished.finish(0)).won).toBe(true);
    expect(() => finished.finish(0)).toThrow('This game is already closed.');
    await expect(finished.oracles.challenge(null)).rejects.toThrow('This game is already closed.');

    const disposed = createDpNoiseChallenge('epsilon-five', { randomBit: () => 0, sampleNoise: () => 0 });
    disposed.dispose?.();
    await expect(disposed.oracles.challenge(null)).rejects.toThrow('This game is already closed.');
    expect(() => disposed.finish(0)).toThrow('This game is already closed.');
  });

  it('parses exactly the numbers 0 and 1 and refuses unknown settings and invalid views', () => {
    const game = createDpNoiseChallenge('epsilon-one', { randomBit: () => 0, sampleNoise: () => 0 });
    expect(game.parseResult(0)).toBe(0);
    expect(game.parseResult(1)).toBe(1);
    for (const answer of [0.5, 1.5, '1', [1], { guess: 1 }, undefined, Number.NaN]) {
      expect(() => game.parseResult(answer), String(answer)).toThrow('adversary(oracle) must return the integer 0 or 1.');
    }
    expect(() => createDpNoiseChallenge('epsilon-two' as DpNoiseMode)).toThrow('Unknown privacy setting.');
    expect(() => buildChallengeView('epsilon-one', 2 as 0 | 1, 0)).toThrow('The hidden world must be 0 or 1.');
    expect(() => buildChallengeView('epsilon-one', 0, 0.5)).toThrow('Noise must be a safe integer.');
  });

  it('a real game draws a new hidden bit and new noise with the crypto generator every time', async () => {
    const games = 300;
    const releases = new Set<number>();
    let zeroWins = 0;
    for (let index = 0; index < games; index += 1) {
      const game = createDpNoiseChallenge('epsilon-tenth');
      const view = await game.oracles.challenge(null) as unknown as { release: number };
      releases.add(view.release);
      zeroWins += Number((await game.finish(0)).won);
    }
    // A fair bit gives 300 equal bits with probability 2^-299; noise of mean size 10 gives far more than 10 releases.
    expect(zeroWins).toBeGreaterThan(0);
    expect(zeroWins).toBeLessThan(games);
    expect(releases.size).toBeGreaterThan(10);
  });

  it('the post-game transcript and record show the release, never the noise, and the bit only after the answer', async () => {
    const game = createDpNoiseChallenge('epsilon-tenth', { randomBit: () => 1, sampleNoise: () => -4 });
    await game.oracles.challenge(null);
    const outcome = await game.finish(0);
    expect(outcome.queries).toEqual([{ method: 'challenge', input: 'None', output: 'release 2, candidates [5, 6], ε = 1/10' }]);
    expect(outcome.record).toEqual({ setting: 'epsilon-tenth', release: 2 });
    expect(outcome.distinguishing).toEqual({ bit: 1, guess: 0 });
    expect(outcome.detail).toBe('Your guess was 0; the hidden world was 1.');
    expect(JSON.stringify([outcome.queries, outcome.record])).not.toMatch(/-4|noise/);

    const silent = createDpNoiseChallenge('epsilon-five', { randomBit: () => 0, sampleNoise: () => 0 });
    expect((await silent.finish(0)).queries).toEqual([]);
    const whole = createDpNoiseChallenge('epsilon-five', { randomBit: () => 0, sampleNoise: () => 2 });
    await whole.oracles.challenge(null);
    expect((await whole.finish(1)).queries[0]?.output).toBe('release 7, candidates [5, 6], ε = 5');
  });

  it('checker and rendered title agree for correct and incorrect answers', async () => {
    const correct = createDpNoiseChallenge('epsilon-one', { randomBit: () => 1, sampleNoise: () => 0 });
    const accepted = await correct.finish(1);
    expect(accepted.won).toBe(true);
    expect(accepted.title).toBe('Correct neighboring world');

    const wrong = createDpNoiseChallenge('epsilon-one', { randomBit: () => 0, sampleNoise: () => 0 });
    const rejected = await wrong.finish(1);
    expect(rejected.won).toBe(false);
    expect(rejected.title).toBe('Incorrect neighboring world');
  });
});
