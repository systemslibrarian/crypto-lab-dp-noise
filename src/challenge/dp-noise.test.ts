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
