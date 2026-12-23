import {
  readingEntries,
  renderReadingSection,
  withReadingNotes,
  type ReadingData,
  type StudentExerciseCard,
} from 'crypto-lab-hidden-bit/experiments';

/** Relevant library sections were read before these notes were written.
 * DOI metadata was verified on 12 December 2026, using DataCite after Crossref
 * returned 404 for the arXiv DOI. */
export const READING_DATA = {
  papers: {
    foundations: {
      doi: '10.1561/0400000042',
      cite:
        'Cynthia Dwork and Aaron Roth, “The Algorithmic Foundations of Differential Privacy,” Foundations and Trends® in Theoretical Computer Science, vol. 9, nos. 3–4, 2014, pp. 211–487',
      short: 'Dwork and Roth (2014)',
      library: 'DWORK-ROTH-2014',
      checkedUtc: '2026-12-12',
    },
    floatingPoint: {
      doi: '10.1145/2382196.2382264',
      cite:
        'Ilya Mironov, “On significance of the least significant bits for differential privacy,” Proceedings of the 2012 ACM Conference on Computer and Communications Security, 2012, pp. 650–661',
      short: 'Mironov (2012)',
      library: 'CL21845',
      checkedUtc: '2026-12-12',
    },
    bounded: {
      doi: '10.48550/arxiv.1808.10410',
      cite:
        'Naoise Holohan, Spiros Antonatos, Stefano Braghin and Pól Mac Aonghusa, “The Bounded Laplace Mechanism in Differential Privacy,” arXiv, 2018',
      short: 'Holohan et al. (2018)',
      library: 'ARX-1808.10410v1',
      checkedUtc: '2026-12-12',
    },
    discreteGaussian: {
      doi: '10.29012/jpc.784',
      cite:
        'Clement Canonne, Gautam Kamath and Thomas Steinke, “Discrete Gaussian for Differential Privacy,” Journal of Privacy and Confidentiality, vol. 12, no. 1, 2022',
      short: 'Canonne, Kamath and Steinke (2022)',
      library: 'CKS-DISCRETE-GAUSSIAN',
      checkedUtc: '2026-12-12',
    },
    analyticGaussian: {
      url: 'https://proceedings.mlr.press/v80/balle18a.html',
      cite:
        'Borja Balle and Yu-Xiang Wang, “Improving the Gaussian Mechanism for Differential Privacy: Analytical Calibration and Optimal Denoising,” Proceedings of the 35th International Conference on Machine Learning, 2018, pp. 394–403',
      short: 'Balle and Wang (PMLR 2018)',
      library: 'BALLE-WANG-2018',
      checkedUtc: '2026-12-12',
    },
  },
  exhibits: {
    definition: [
      { paper: 'foundations', why: 'The formal neighboring-database definition and the classical Laplace and Gaussian mechanism theorems support the guarantee and dial exhibits.' },
    ],
    guess: [
      { paper: 'foundations', why: 'The privacy-loss interpretation supplies the likelihood-ratio bound behind the neighboring-world guessing ceiling.' },
    ],
    dial: [
      { paper: 'floatingPoint', why: 'Sections 3–5 show how floating-point sampling artifacts can disclose information even when the ideal continuous distribution has the desired guarantee.' },
      { paper: 'bounded', why: 'Sections 3–4 derive the normalization correction needed when Laplace noise is bounded rather than merely clipped or resampled without analysis.' },
      { paper: 'discreteGaussian', why: 'Algorithms 1–3 and the privacy analysis motivate exact discrete sampling and the separate accounting caveat stated by this lab.' },
      { paper: 'analyticGaussian', why: 'Theorem 8 and Algorithm 1 give the analytical Gaussian calibration used for the displayed continuous reference mechanism.' },
    ],
    challenge: [
      { paper: 'foundations', why: 'Read the definition of differential privacy for neighboring databases and the likelihood ratio between them. Use them to find the best guessing rule and its success rate.' },
      { paper: 'discreteGaussian', why: 'Exact sampling with whole numbers only: the reason this Challenge draws its noise with integer coin flips and never from a floating-point random number.' },
    ],
    scope: [
      { paper: 'floatingPoint', why: 'The attack is the reason the page labels its textbook floating-point option as an illustration rather than an exact implementation claim.' },
      { paper: 'bounded', why: 'The bounded mechanism is a distinct analyzed distribution; it must not be conflated with clipping or with the sampler’s implausible-run tripwire.' },
      { paper: 'analyticGaussian', why: 'The paper analyzes the continuous Gaussian mechanism, matching the page’s warning that its discrete cross-check is not a new proof of discrete accounting.' },
    ],
  },
  labels: {
    definition: 'Definition and guarantee',
    guess: 'Neighboring-world guessing',
    dial: 'Mechanism and usefulness dial',
    challenge: 'Challenge',
    scope: 'What this demo does and does not prove',
  },
} as const satisfies ReadingData;

export function withReading(id: string, card: StudentExerciseCard): StudentExerciseCard {
  return withReadingNotes(READING_DATA, id, card);
}

export function readingSectionMarkup(): string {
  return renderReadingSection(READING_DATA);
}

export function readingSources() {
  return readingEntries(READING_DATA);
}
