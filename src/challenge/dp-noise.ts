import type { StudentGame, StudentQuery, WireValue } from 'crypto-lab-hidden-bit/experiments';
import { sampleDiscreteLaplace } from '../dp/discrete';
import { rat, type Rational } from '../dp/rational';
import { cryptoRng, uniformBelow, type Rng } from '../dp/rng';

export type DpNoiseMode = 'epsilon-tenth' | 'epsilon-one' | 'epsilon-five';

export const DP_NOISE_MODES: readonly DpNoiseMode[] = ['epsilon-tenth', 'epsilon-one', 'epsilon-five'];

export const DP_NOISE_EPSILON: Readonly<Record<DpNoiseMode, Rational>> = {
  'epsilon-tenth': rat(1, 10),
  'epsilon-one': rat(1),
  'epsilon-five': rat(5),
};

export interface DpNoiseView {
  readonly release: number;
  readonly candidates: readonly [5, 6];
  readonly epsilon: { readonly numerator: number; readonly denominator: number };
}

export function buildChallengeView(mode: DpNoiseMode, bit: 0 | 1, noise: number): DpNoiseView {
  if (!DP_NOISE_MODES.includes(mode)) throw new TypeError('Unknown privacy setting.');
  if (bit !== 0 && bit !== 1) throw new TypeError('The hidden world must be 0 or 1.');
  if (!Number.isSafeInteger(noise)) throw new TypeError('Noise must be a safe integer.');
  const epsilon = DP_NOISE_EPSILON[mode];
  return {
    release: 5 + bit + noise,
    candidates: [5, 6],
    epsilon: { numerator: Number(epsilon.n), denominator: Number(epsilon.d) },
  };
}

export interface DpNoisePlatform {
  readonly randomBit: () => 0 | 1;
  readonly sampleNoise: (epsilon: Rational) => number;
}

function defaultPlatform(): DpNoisePlatform {
  return platformFromRng(cryptoRng());
}

export function platformFromRng(rng: Rng): DpNoisePlatform {
  return {
    randomBit: () => Number(uniformBelow(rng, 2n)) as 0 | 1,
    sampleNoise: (epsilon) => sampleDiscreteLaplace(rng, epsilon),
  };
}

function epsilonText(epsilon: DpNoiseView['epsilon']): string {
  return epsilon.denominator === 1 ? String(epsilon.numerator) : `${epsilon.numerator}/${epsilon.denominator}`;
}

function readGuess(raw: unknown): 0 | 1 {
  if (raw === 0 || raw === 1) return raw;
  throw new TypeError('adversary(oracle) must return the integer 0 or 1.');
}

export function theoreticalSuccess(mode: DpNoiseMode): number {
  const epsilon = DP_NOISE_EPSILON[mode];
  const value = Number(epsilon.n) / Number(epsilon.d);
  return Math.exp(value) / (1 + Math.exp(value));
}

export function createDpNoiseChallenge(
  mode: DpNoiseMode,
  platform: DpNoisePlatform = defaultPlatform(),
): StudentGame<0 | 1> {
  if (!DP_NOISE_MODES.includes(mode)) throw new TypeError('Unknown privacy setting.');
  const bit = platform.randomBit();
  const noise = platform.sampleNoise(DP_NOISE_EPSILON[mode]);
  const view = buildChallengeView(mode, bit, noise);
  const transcript: StudentQuery[] = [];
  let sampled = false;
  let closed = false;
  let failure: Error | undefined;

  const fail = (cause: unknown): never => {
    failure ??= cause instanceof Error ? cause : new Error('The oracle failed.');
    throw failure;
  };
  const checkOpen = (): void => {
    if (failure) throw failure;
    if (closed) throw new Error('This game is already closed.');
  };

  return {
    oracles: Object.freeze({
      challenge: async (argument: unknown) => {
        checkOpen();
        if (argument !== null) return fail(new TypeError('Call challenge(None).'));
        if (sampled) return fail(new Error('This game allows one challenge(None) call.'));
        sampled = true;
        transcript.push({
          method: 'challenge',
          input: 'None',
          output: `release ${view.release}, candidates [5, 6], ε = ${epsilonText(view.epsilon)}`,
        });
        return structuredClone(view) as unknown as WireValue;
      },
    }),
    parseResult: readGuess,
    finish: (answer: 0 | 1) => {
      checkOpen();
      const guess = readGuess(answer);
      closed = true;
      return {
        won: guess === bit,
        title: guess === bit ? 'Correct neighboring world' : 'Incorrect neighboring world',
        detail: `Your guess was ${guess}; the hidden world was ${bit}.`,
        queries: transcript.map((entry) => ({ ...entry })),
        distinguishing: { bit, guess },
        record: { setting: mode, release: view.release },
      };
    },
    dispose: () => {
      closed = true;
    },
  };
}
