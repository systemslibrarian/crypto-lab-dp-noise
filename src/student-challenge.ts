import { mountStudentWorkspace, type StudentExercise } from 'crypto-lab-hidden-bit/experiments';
import {
  createDpNoiseChallenge,
  theoreticalSuccess,
  type DpNoiseMode,
} from './challenge/dp-noise';
import { withReading } from './reading';

export const PYTHON_STARTER = `def adversary(oracle) -> int:
    view = oracle.challenge(None)
    r = view["release"]
    # r is the noisy count, an int.
    # view["candidates"] is [5, 6].
    # Return 0 for true count 5
    # or 1 for true count 6.
    # TODO: which count is more
    # likely to give this r?
    return 0
`;

export const PYTHON_SOLUTION = `def adversary(oracle) -> int:
    view = oracle.challenge(None)
    r = view["release"]
    # From 6 up, r is e^ε times
    # more likely with count 6
    # than with count 5. From 5
    # down, it is the other way
    # round. So return the count
    # on the same side as r.
    return 1 if r >= 6 else 0
`;

const pythonApiHint =
  'def adversary(oracle) -> int returns 0 (true count 5) or 1 (true count 6). view = oracle.challenge(None) may be called once in each game. It returns a dict: view["release"] is the noisy count (an int), view["candidates"] is [5, 6], and view["epsilon"] is ε as a fraction, for example {"numerator": 1, "denominator": 10} for ε = 1/10. The hidden bit and the noise are never returned.';

/** The shared quick reference uses encrypt as its example; this game has only challenge. */
const QUICK_REFERENCE_CALL =
  'Your function gets the answer of each call directly: <code>view = oracle.challenge(None)</code>. This game has no other oracle method. An <code>async def adversary</code> program must write <code>view = await oracle.challenge(None)</code>.';
const QUICK_REFERENCE_RETURN =
  'Return <code>1</code> when you think the true count is 6 and <code>0</code> when you think it is 5. <code>True</code> and <code>False</code> count as 1 and 0.';

const NOISE: Readonly<Record<DpNoiseMode, string>> = {
  'epsilon-tenth': 'Strong privacy: the noise is on average about 10 away from 0, up or down, much more than the difference of 1 between the two counts.',
  'epsilon-one': 'Middle setting: the noise is on average about 1 away from 0, up or down, as large as the difference between the two counts.',
  'epsilon-five': 'Weak privacy: the noise is 0 in about 99 of 100 games.',
};

function exercise(mode: DpNoiseMode, label: string, epsilonLabel: string): StudentExercise<0 | 1> {
  const success = theoreticalSuccess(mode);
  const advantage = 2 * success - 1;
  const value = epsilonLabel.replace('ε = ', '');
  const exponent = value.includes('/') ? `(${value})` : value;
  const prediction = `The best possible success rate at ${epsilonLabel} is e^${exponent} / (1 + e^${exponent}) = ${(100 * success).toFixed(2)}%, a signed advantage of ${advantage.toFixed(4)}. A program that always returns 0 wins 50% of games.`;
  return {
    id: mode,
    label,
    description: `Guess the true count, 5 or 6, from one noisy release at ${epsilonLabel}. ${NOISE[mode]}`,
    inputHint: 'Each game draws a new hidden bit and new noise. The candidates [5, 6] and ε stay the same in this setting.',
    apiHint:
      'async function attack(oracle) returns 0 (true count 5) or 1 (true count 6). await oracle.challenge(null) may be called once in each game and returns release, candidates and epsilon.',
    metric: {
      kind: 'distinguishing',
      explanation:
        'Success rate: the share of games in which your answer was the hidden bit. Signed advantage: 2 × success rate − 1, so 0 means no better than tossing a coin and 1 means always right. The Wilson 95% interval shows how far the true advantage may be from this sample.',
    },
    card: withReading('challenge', {
      construction: `Discrete-Laplace noise on a count, ${epsilonLabel}`,
      game: `A fair coin picks the hidden bit b. The true count is 5 + b. The game adds one fresh noise value (a whole number, drawn exactly with Pr[noise = z] proportional to e^(−ε·|z|)) and challenge(None) returns only the sum, called the release, with the candidates [5, 6] and ε.`,
      budget:
        'At most one challenge(None) call in each game. A second call, any argument other than None, an answer other than 0 or 1, an error in your program, or more than 4 seconds in one game stops the whole batch with an error. Such a game is never counted as a loss.',
      predict: `Before you run: what is the best success rate any program can reach at ${epsilonLabel}? And what does a program that always returns 0 reach?`,
    }),
    starter: 'async function attack(oracle) {\n  const view = await oracle.challenge(null);\n  void view;\n  return 0;\n}',
    python: { starter: PYTHON_STARTER, apiHint: pythonApiHint },
    worked: {
      source: 'async function attack(oracle) {\n  const view = await oracle.challenge(null);\n  return view.release >= view.candidates[1] ? 1 : 0;\n}',
      pythonSource: PYTHON_SOLUTION,
      title: 'Guess the count on the release’s side',
      prediction,
      explanation:
        'A release r has probability proportional to e^(−ε·|r − count|). For every r of 6 or more, r is e^ε times more likely when the count is 6 than when it is 5. For every r of 5 or less, it is e^ε times more likely when the count is 5. So the best rule is: return 1 when r ≥ 6, else 0. This rule is right exactly when the noise is 0 or pushes the release away from the other count, which happens with probability e^ε / (1 + e^ε). ε-differential privacy promises that no program can do better than this number, and this noise reaches it. A smaller ε is stronger protection: at ε = 1/10 even the best program wins only about 52.5% of games, close to tossing a coin.',
    },
    createGame: () => createDpNoiseChallenge(mode),
  };
}

export const dpNoiseExercises: readonly StudentExercise<0 | 1>[] = [
  // Short labels: the closed menu shows the whole label at 380 px.
  exercise('epsilon-tenth', 'Strong: ε = 1/10', 'ε = 1/10'),
  exercise('epsilon-one', 'Middle: ε = 1', 'ε = 1'),
  exercise('epsilon-five', 'Weak: ε = 5', 'ε = 5'),
];

/** Replace the two lines of the shared quick reference that name another game's oracle. */
export function adaptQuickReference(panel: HTMLElement): void {
  for (const item of panel.querySelectorAll('#student-python-reference li')) {
    const text = item.textContent ?? '';
    if (text.includes('oracle.encrypt(m)')) item.innerHTML = QUICK_REFERENCE_CALL;
    else if (text.startsWith('Return shapes')) item.innerHTML = QUICK_REFERENCE_RETURN;
  }
}

export function mountDpNoiseChallenge(panel: HTMLElement): void {
  mountStudentWorkspace(panel, {
    exercises: dpNoiseExercises,
    kind: 'Distinguish',
    level: 'Advanced',
    goal: 'Write a Python program that sees one noisy count and guesses which of two neighboring databases produced it.',
    heading: 'Challenge',
    kicker: 'STUDENT-WRITTEN PYTHON',
    intro:
      'Differential privacy adds random noise to an answer, so that one person’s data changes the result very little. Here you are the attacker. Your program sees one noisy count and guesses whether the true count was 5 or 6, that is, whether one more person is in the database. Run the same program at three values of ε and measure how often it is right.',
    rules:
      'In every game a fair coin picks the hidden bit b, and the true count is 5 + b. The game adds fresh discrete-Laplace noise and gives your program only the sum, the release. Call oracle.challenge(None) at most once, then return 0 or 1. You win a game when your answer is b. A program that ignores the release wins about half of the games.',
    worlds: [
      { label: 'b = 0', title: 'True count is 5', description: 'The database without the extra person. Return 0 for this world.' },
      { label: 'b = 1', title: 'True count is 6', description: 'The same database with one more person. Return 1 for this world.' },
    ],
    runtimeHint:
      'Your program runs in a separate Python worker. Each game may take at most 4 seconds; a slower game stops the batch, and the next Run starts a fresh worker.',
    traceHint:
      'The last finished game. During a game your program sees only the release, the candidates and ε. The hidden bit is shown only after your answer.',
    languages: ['python'],
    defaultTrials: 100,
    maxTrials: 500,
    pythonKit: { href: 'dp-noise-python-kit.zip', label: 'Download the Python kit' },
    exportFilename: 'dp-noise-distinguisher-experiment.json',
    onMount: adaptQuickReference,
  });
}
