import { mountStudentWorkspace, type StudentExercise } from 'crypto-lab-hidden-bit/experiments';
import {
  createDpNoiseChallenge,
  theoreticalSuccess,
  type DpNoiseMode,
} from './challenge/dp-noise';
import { withReading } from './reading';

export const PYTHON_STARTER = `def adversary(oracle) -> int:
    view = oracle.challenge(None)
    # TODO: use the released count and the two public candidates.
    _ = view
    return 0
`;

export const PYTHON_SOLUTION = `def adversary(oracle) -> int:
    view = oracle.challenge(None)
    return 1 if view["release"] >= view["candidates"][1] else 0
`;

const pythonApiHint =
  'def adversary(oracle) -> int returns exactly 0 or 1. oracle.challenge(None) may be called once and returns a dict with release: int, candidates: list[int] equal to [5, 6], and epsilon: a public numerator/denominator dict. The true count, hidden bit, noise and random state are not returned.';

function exercise(mode: DpNoiseMode, label: string, epsilonLabel: string): StudentExercise<0 | 1> {
  const success = theoreticalSuccess(mode);
  const advantage = 2 * success - 1;
  const prediction = `Ideal uncapped discrete Laplace: optimal success ${(100 * success).toFixed(2)}%, signed advantage ${advantage.toFixed(4)}.`;
  return {
    id: mode,
    label,
    description: `Distinguish neighboring counts 5 and 6 from one exact discrete-Laplace release at ${epsilonLabel}.`,
    inputHint:
      'Every independent trial samples a fresh fair hidden bit and fresh exact lattice noise. The public candidates and epsilon stay fixed for the selected exercise.',
    apiHint:
      'async function attack(oracle) returns 0 or 1. await oracle.challenge(null) may be called once and returns release, candidates and epsilon.',
    metric: {
      kind: 'distinguishing',
      explanation:
        'Success is the fraction of correct neighboring-world guesses. Signed advantage is twice that rate minus one, with the Wilson success interval transformed to the same scale.',
    },
    card: withReading('challenge', {
      construction: label,
      game: 'A fair hidden bit selects true count 5 or 6; the oracle adds fresh exact discrete-Laplace noise and releases one integer.',
      budget: 'One immutable challenge call is allowed. A malformed or repeated call, wrong return type, exception or timeout ends the batch as an error.',
      predict: prediction,
    }),
    starter: 'async function attack(oracle) {\n  const view = await oracle.challenge(null);\n  void view;\n  return 0;\n}',
    python: { starter: PYTHON_STARTER, apiHint: pythonApiHint },
    worked: {
      source: 'async function attack(oracle) {\n  const view = await oracle.challenge(null);\n  return view.release >= view.candidates[1] ? 1 : 0;\n}',
      pythonSource: PYTHON_SOLUTION,
      title: 'Split the integer line between the neighboring counts',
      prediction,
      explanation:
        'For every release at least 6, world 1 has the larger likelihood; below 6, world 0 does. Under the ideal uncapped distribution this threshold succeeds with e^epsilon divided by 1 plus e^epsilon. The implementation has an unreachable-in-practice fail-closed run-length tripwire, so the measured browser distribution is technically conditional on that tripwire not firing.',
    },
    createGame: () => createDpNoiseChallenge(mode),
  };
}

export const dpNoiseExercises: readonly StudentExercise<0 | 1>[] = [
  exercise('epsilon-tenth', 'Strong privacy: ε = 1/10', 'ε = 1/10'),
  exercise('epsilon-one', 'Middle setting: ε = 1', 'ε = 1'),
  exercise('epsilon-five', 'Weak privacy: ε = 5', 'ε = 5'),
];

export function mountDpNoiseChallenge(panel: HTMLElement): void {
  mountStudentWorkspace(panel, {
    exercises: dpNoiseExercises,
    kind: 'Distinguish',
    level: 'Intermediate',
    goal: 'Write a Python distinguisher and measure how epsilon changes what one noisy count reveals.',
    heading: 'Challenge',
    kicker: 'STUDENT-WRITTEN PYTHON',
    intro:
      'Take the role of an observer who receives one privacy-protected count. Your program must decide which of two neighboring databases produced it. Repeating the same attack at three privacy settings turns epsilon from a formula into a measured limit on inference.',
    rules:
      'Every independent trial samples a fair hidden bit, selects true count 5 or 6, and draws fresh exact discrete-Laplace noise. Call challenge once with None, then return the integer 0 or 1. The hidden bit, true count, sampled noise and random state never cross the oracle bridge.',
    worlds: [
      { label: 'b = 0', title: 'True count is 5', description: 'The first neighboring database supplies the query answer.' },
      { label: 'b = 1', title: 'True count is 6', description: 'The second database differs by one person and supplies the query answer.' },
    ],
    runtimeHint:
      'Python runs in a dedicated worker with an external deadline. A timeout terminates that worker; a later Run starts a clean worker and fresh games.',
    traceHint:
      'The transcript records only that one noisy count was released. It never exports the hidden bit, true count, sampled noise or random state before scoring.',
    languages: ['python'],
    defaultTrials: 100,
    maxTrials: 500,
    pythonKit: { href: 'dp-noise-python-kit.zip', label: 'Download the Python kit' },
    exportFilename: 'dp-noise-distinguisher-experiment.json',
  });
}
