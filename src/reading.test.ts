import { describe, expect, it } from 'vitest';
import { readingEntries, renderReadingSection } from 'crypto-lab-hidden-bit/experiments';
import { READING_DATA } from './reading';

const PINNED = [
  '10.1561/0400000042',
  '10.1145/2382196.2382264',
  '10.48550/arxiv.1808.10410',
  '10.29012/jpc.784',
] as const;

describe('Further reading data', () => {
  it('pins the reviewed DOI set and official PMLR source', () => {
    const papers = Object.values(READING_DATA.papers);
    expect(papers.flatMap((paper) => ('doi' in paper ? [paper.doi] : []))).toEqual(PINNED);
    expect(papers.find((paper) => paper.library === 'BALLE-WANG-2018')).toMatchObject({
      url: 'https://proceedings.mlr.press/v80/balle18a.html',
    });
  });

  it('names real exhibit ids and renders matching DOI text and hrefs', () => {
    const ids = new Set(['definition', 'guess', 'dial', 'challenge', 'scope']);
    for (const id of Object.keys(READING_DATA.exhibits)) expect(ids.has(id)).toBe(true);
    const html = renderReadingSection(READING_DATA);
    for (const doi of PINNED) {
      expect(html).toContain(`href="https://doi.org/${doi}"`);
      expect(html).toContain(`>doi:${doi}</a>`);
    }
    expect(readingEntries(READING_DATA)).toHaveLength(5);
  });

  it('keeps audited card-note prose free of DOI decimal fractions', () => {
    for (const notes of Object.values(READING_DATA.exhibits)) {
      for (const note of notes) expect(note.why).not.toMatch(/\b\d+\.\d+\b/);
    }
  });
});
