import 'crypto-lab-hidden-bit/experiments/style.css';
import './style.css';
import { readingSectionMarkup } from './reading';
import { mountDpNoiseChallenge } from './student-challenge';
import { initBounds } from './ui/bounds';
import { initBudget } from './ui/budget';
import { initDefinition } from './ui/definition';
import { initDeployments } from './ui/deployments';
import { initDial } from './ui/dial';
import { initDiversity } from './ui/diversity';
import { initExit } from './ui/exit';
import { initGeo } from './ui/geo';
import { initGuess } from './ui/guess';
import { initLeak } from './ui/leak';
import { initLink } from './ui/link';
import { initObjectives } from './ui/objectives';
import { initPath } from './ui/path';
import { initPredictions } from './ui/predict';
import { initRandom } from './ui/random';
import { initTeaching } from './ui/teaching';

// Order matters in exactly two places. `initRandom` must be subscribed before
// anything can flip classroom mode, so the seeded stream is rewound before the
// first draw is taken from it. `initPath` must subscribe before `initLink`,
// because the navigator re-creates the readout's mount element on every render
// and the link module fills it — a subscriber that ran first would paint into a
// node that is about to be discarded.
initRandom();
initObjectives();
initPath();
initTeaching();
initPredictions();
initLeak();
initDiversity();
initDefinition();
initGuess();
initDial();
initBounds();
initBudget();
initDeployments();
initGeo();
initExit();
initLink();

mountDpNoiseChallenge(document.getElementById('challenge') as HTMLElement);

const reading = document.getElementById('lecture-reading');
if (reading) {
  const fragment = new DOMParser().parseFromString(`<body>${readingSectionMarkup()}</body>`, 'text/html');
  reading.replaceChildren(...Array.from(fragment.body.childNodes));
}

const challengeHashes = new Set(['#challenge', '#student-adversary', '#attack-challenge']);
function activateChallengeHash(): void {
  const sharedProgram = location.hash.startsWith('#share=');
  if (!sharedProgram && !challengeHashes.has(location.hash)) return;
  if (!sharedProgram && location.hash !== '#challenge') history.replaceState(null, '', '#challenge');
  requestAnimationFrame(() => document.getElementById('challenge')?.scrollIntoView({ block: 'start' }));
}

window.addEventListener('hashchange', activateChallengeHash);
activateChallengeHash();
