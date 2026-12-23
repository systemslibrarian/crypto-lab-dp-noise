import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EXHIBIT_NOTES, READING_LIST, withReading } from './reading';

const PINNED = [
  '10.1561/0400000042',
  '10.1007/11681878_14',
  '10.1145/1401890.1401926',
  '10.1145/2382196.2382264',
  '10.1109/sp46214.2022.9833672',
  '10.48550/arxiv.1808.10410',
  '10.29012/jpc.784',
] as const;
const PMLR = 'https://proceedings.mlr.press/v80/balle18a.html';

describe('Further reading data', () => {
  it('pins the reviewed DOI set and official PMLR source', () => {
    expect(READING_LIST.flatMap((paper) => (paper.doi ? [paper.doi] : []))).toEqual(PINNED);
    expect(READING_LIST.map((paper) => paper.doi ?? paper.officialSource)).toEqual([...PINNED, PMLR]);
    expect(READING_LIST.find((paper) => paper.citation.includes('Balle and Yu-Xiang Wang'))).toMatchObject({
      doi: null,
      officialSource: PMLR,
      linkLabel: 'Official source (no DOI)',
    });
    expect(READING_LIST.map((paper) => paper.catalogId)).toEqual([
      null, 'CL16776', null, 'CL21845', 'CL27601', 'ARX-1808.10410v1', null, null,
    ]);
  });

  it('names real exhibits and writes matching DOI text and hrefs into the page and README', () => {
    const labels = new Set([
      'Definition and guarantee',
      'Neighboring-world guessing',
      'Mechanism and usefulness dial',
      'Release criteria and the intersection attack',
      'Challenge',
      'What this demo does and does not prove',
    ]);
    for (const paper of READING_LIST) {
      for (const part of paper.label.split(', ')) expect(labels.has(part)).toBe(true);
    }
    const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    for (const id of ['definition', 'guess', 'dial', 'leak', 'scope', 'challenge']) expect(page).toContain(`id="${id}"`);
    expect(Object.keys(EXHIBIT_NOTES)).toEqual(['challenge']);
    for (const file of ['../index.html', '../README.md']) {
      const text = readFileSync(new URL(file, import.meta.url), 'utf8');
      const start = text.indexOf('<!-- BEGIN GENERATED FURTHER READING -->');
      const block = text.slice(start, text.indexOf('<!-- END GENERATED FURTHER READING -->'));
      expect(start).toBeGreaterThan(-1);
      let previous = -1;
      for (const doi of PINNED) {
        const href = file.endsWith('.html') ? `href="https://doi.org/${doi}"` : `(https://doi.org/${doi})`;
        const visible = file.endsWith('.html') ? `>doi:${doi}</a>` : `[doi:${doi}]`;
        expect(block).toContain(href);
        expect(block.indexOf(visible)).toBeGreaterThan(previous);
        previous = block.indexOf(visible);
      }
      expect(block.indexOf('Official source (no DOI)')).toBeGreaterThan(previous);
    }
    expect(READING_LIST).toHaveLength(8);
  });

  it('keeps audited card-note prose free of DOI decimal fractions', () => {
    for (const notes of Object.values(EXHIBIT_NOTES)) {
      for (const note of notes) expect(note.why).not.toMatch(/\b\d+\.\d+\b/);
    }
    for (const paper of READING_LIST) expect(paper.note).not.toMatch(/\b\d+\.\d+\b/);
  });

  it('derives the Challenge card notes and links from the same data', () => {
    const card = withReading('challenge', { construction: 'c', game: 'g', budget: 'b', predict: 'p' });
    expect(card.notes).toHaveLength(2);
    expect(card.notes?.[0]).toContain('The Algorithmic Foundations of Differential Privacy');
    expect(card.links?.map((link) => link.href)).toEqual([
      'https://doi.org/10.1561/0400000042',
      'https://doi.org/10.29012/jpc.784',
    ]);
    // Each card sentence is the "Challenge:" part of the same entry's note on the page.
    for (const { paper, why } of EXHIBIT_NOTES.challenge) {
      expect(READING_LIST.find((entry) => entry.doi === paper)?.note).toContain(`Challenge: ${why}`);
    }
  });
});
