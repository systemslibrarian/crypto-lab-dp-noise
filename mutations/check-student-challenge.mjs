import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const sourcePath = resolve(root, 'src/challenge/dp-noise.ts');
const original = readFileSync(sourcePath, 'utf8');
const evidencePath = resolve(root, 'docs/evidence/student-challenge-mutations.json');

const mutations = [
  {
    id: 'invert-win-check',
    from: 'won: guess === bit,',
    to: 'won: guess !== bit,',
    owner: 'checker and rendered title agree for correct and incorrect answers',
  },
  {
    id: 'invert-result-title-check',
    from: "title: guess === bit ? 'Correct neighboring world' : 'Incorrect neighboring world',",
    to: "title: guess !== bit ? 'Correct neighboring world' : 'Incorrect neighboring world',",
    owner: 'checker and rendered title agree for correct and incorrect answers',
  },
  {
    id: 'reject-valid-result-type',
    from: 'if (raw === 0 || raw === 1) return raw;',
    to: "if (typeof raw === 'number') return raw as 0 | 1;",
    owner: 'is one-shot, immutable, typed and fail-closed',
  },
  {
    id: 'invert-challenge-argument-guard',
    from: "if (argument !== null) return fail(new TypeError('Call challenge(None).'));",
    to: "if (argument === null) return fail(new TypeError('Call challenge(None).'));",
    owner: 'is one-shot, immutable, typed and fail-closed',
  },
  {
    id: 'invert-one-query-budget',
    from: "if (sampled) return fail(new Error('This game allows one challenge(None) call.'));",
    to: "if (!sampled) return fail(new Error('This game allows one challenge(None) call.'));",
    owner: 'is one-shot, immutable, typed and fail-closed',
  },
  {
    id: 'reverse-neighboring-count-map',
    from: 'release: 5 + bit + noise,',
    to: 'release: 5 - bit + noise,',
    owner: 'independently reproduces every shared browser/Python fixture',
  },
  {
    id: 'freeze-hidden-bit-at-zero',
    from: 'randomBit: () => Number(uniformBelow(rng, 2n)) as 0 | 1,',
    to: 'randomBit: () => Number(uniformBelow(rng, 1n)) as 0 | 1,',
    owner: 'the authoritative sampler reaches the derived solution rates and the fair-bit control stays at chance',
  },
  {
    id: 'remove-discrete-laplace-noise',
    from: 'sampleNoise: (epsilon) => sampleDiscreteLaplace(rng, epsilon),',
    to: 'sampleNoise: (epsilon) => sampleDiscreteLaplace(rng, epsilon) * 0,',
    owner: 'the authoritative sampler reaches the derived solution rates and the fair-bit control stays at chance',
  },
  {
    id: 'invert-derived-success-exponent',
    from: 'return Math.exp(value) / (1 + Math.exp(value));',
    to: 'return Math.exp(-value) / (1 + Math.exp(-value));',
    owner: 'pins the independently derived ideal success rates',
  },
  {
    id: 'ignore-sticky-failure',
    from: 'if (failure) throw failure;',
    to: 'if (failure && closed) throw failure;',
    owner: 'a caught oracle error, a finished game and a disposed game refuse every later call',
  },
  {
    id: 'finish-leaves-game-open',
    from: 'const guess = readGuess(answer);\n      closed = true;',
    to: 'const guess = readGuess(answer);',
    owner: 'a caught oracle error, a finished game and a disposed game refuse every later call',
  },
  {
    id: 'dispose-leaves-game-open',
    from: 'dispose: () => {\n      closed = true;\n    },',
    to: 'dispose: () => {},',
    owner: 'a caught oracle error, a finished game and a disposed game refuse every later call',
  },
  {
    id: 'challenge-never-marked-used',
    from: '        sampled = true;\n',
    to: '',
    owner: 'is one-shot, immutable, typed and fail-closed',
  },
  {
    id: 'fixed-default-randomness',
    from: 'return platformFromRng(cryptoRng());',
    to: 'return platformFromRng(cryptoRng() && { nextUint32: () => 7 });',
    owner: 'a real game draws a new hidden bit and new noise with the crypto generator every time',
  },
  {
    id: 'accept-any-number',
    from: 'if (raw === 0 || raw === 1) return raw;',
    to: "if (typeof raw === 'number' && raw >= 0 && raw <= 1) return Math.round(raw) as 0 | 1;",
    owner: 'parses exactly the numbers 0 and 1 and refuses unknown settings and invalid views',
  },
  {
    id: 'record-without-release',
    from: 'record: { setting: mode, release: view.release },',
    to: 'record: { setting: mode, release: 0 },',
    owner: 'the post-game transcript and record show the release, never the noise, and the bit only after the answer',
  },
  {
    id: 'transcript-shows-true-count',
    from: 'output: `release ${view.release}, candidates',
    to: 'output: `release ${view.release - noise}, candidates',
    owner: 'the post-game transcript and record show the release, never the noise, and the bit only after the answer',
  },
];

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, NO_COLOR: '1' },
  });
  return {
    command: [command, ...args].join(' '),
    status: result.status,
    output: `${result.stdout ?? ''}${result.stderr ?? ''}`.slice(-12_000),
  };
}

function challengeTest() {
  return run('npx', ['vitest', 'run', 'src/challenge/dp-noise.test.ts']);
}

function buildHash() {
  const built = run('npm', ['run', 'build']);
  if (built.status !== 0) throw new Error(`production build failed:\n${built.output}`);
  const entry = readdirSync(resolve(root, 'dist/assets')).find((name) => /^index-[A-Za-z0-9_-]+\.js$/.test(name));
  if (!entry) throw new Error('production entry chunk index-<hash>.js was not found');
  const bytes = readFileSync(resolve(root, 'dist/assets', entry));
  return { ...built, entry, sha256: createHash('sha256').update(bytes).digest('hex') };
}

const evidence = {
  schema: 1,
  generatedUtc: new Date().toISOString(),
  baselineCommit: run('git', ['rev-parse', 'HEAD']).output.trim(),
  baseline: null,
  mutations: [],
  final: null,
};

try {
  const cleanTest = challengeTest();
  if (cleanTest.status !== 0) throw new Error(`clean owning test failed:\n${cleanTest.output}`);
  evidence.baseline = buildHash();
  const baselineHash = evidence.baseline.sha256;
  for (const mutation of mutations) {
    const occurrences = original.split(mutation.from).length - 1;
    if (occurrences !== 1) throw new Error(`${mutation.id}: expected one source target, found ${occurrences}`);
    writeFileSync(sourcePath, original.replace(mutation.from, mutation.to));
    const mutatedBuild = buildHash();
    const test = challengeTest();
    if (mutatedBuild.sha256 === baselineHash) throw new Error(`${mutation.id}: production bundle hash did not change`);
    if (test.status === 0) throw new Error(`${mutation.id}: owning test stayed green`);
    writeFileSync(sourcePath, original);
    const restoredBuild = buildHash();
    const restoredTest = challengeTest();
    if (restoredBuild.sha256 !== baselineHash) throw new Error(`${mutation.id}: restored bundle hash differs from baseline`);
    if (restoredTest.status !== 0) throw new Error(`${mutation.id}: owning test did not recover`);
    evidence.mutations.push({
      ...mutation,
      source: 'src/challenge/dp-noise.ts',
      mutatedBuild,
      test,
      restoredBuild,
      restoredTest,
    });
  }
  evidence.final = {
    restored: readFileSync(sourcePath, 'utf8') === original,
    build: buildHash(),
    test: challengeTest(),
  };
  if (!evidence.final.restored || evidence.final.build.sha256 !== evidence.baseline.sha256 || evidence.final.test.status !== 0) {
    throw new Error('final restoration gate failed');
  }
  mkdirSync(resolve(root, 'docs/evidence'), { recursive: true });
  writeFileSync(evidencePath, `${JSON.stringify(evidence, null, 2)}\n`);
  console.log(`Killed ${evidence.mutations.length} Challenge mutations; restored ${evidence.final.build.entry} at ${evidence.final.build.sha256}.`);
} finally {
  writeFileSync(sourcePath, original);
}
