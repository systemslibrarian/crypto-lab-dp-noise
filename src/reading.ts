import {
  withReadingNotes,
  type ReadingData,
  type ReadingPaper,
  type StudentExerciseCard,
} from 'crypto-lab-hidden-bit/experiments';
import readingList from './reading.json';

/** One record of src/reading.json, the page's Further reading list. That list is written into
 * index.html and README.md by scripts/reading-sync.mjs (npm run reading:write). */
export interface ReadingRecord {
  readonly label: string;
  readonly citation: string;
  readonly doi: string | null;
  readonly catalogId: string | null;
  readonly checkedUtc: string;
  readonly officialSource?: string;
  readonly linkLabel?: string;
  readonly noDoiReason?: string;
  readonly note: string;
}

export const READING_LIST: readonly ReadingRecord[] = readingList;

/** The Challenge card also points at two Further reading entries from inside its own panel,
 * under the short names its links show. */
const SHORT_NAMES: Readonly<Record<string, string>> = {
  '10.1561/0400000042': 'Dwork and Roth (2014)',
  '10.29012/jpc.784': 'Canonne, Kamath and Steinke (2022)',
};

const keyOf = (record: ReadingRecord): string => record.doi ?? record.officialSource ?? '';

function recordFor(key: string): ReadingRecord {
  const record = READING_LIST.find((entry) => keyOf(entry) === key);
  if (!record) throw new Error(`An exhibit cites ${key}, which is not in src/reading.json.`);
  return record;
}

function paperFromList(key: string): ReadingPaper {
  const record = recordFor(key);
  const short = SHORT_NAMES[key];
  if (!short) throw new Error(`No short name for ${key}.`);
  return {
    ...(record.doi ? { doi: record.doi } : { url: record.officialSource }),
    cite: record.citation.replace(/\.$/, ''),
    short,
    library: record.catalogId ?? key,
    checkedUtc: record.checkedUtc,
  };
}

/** Exhibit id (an element id on the page) to the Further reading entries its panel cites. Each
 * sentence is also the "Challenge:" part of that entry's note in src/reading.json. */
export const EXHIBIT_NOTES = {
  challenge: [
    {
      paper: '10.1561/0400000042',
      why: 'Read the definition of differential privacy for neighboring databases and the likelihood ratio between them. Use them to find the best guessing rule and its success rate.',
    },
    {
      paper: '10.29012/jpc.784',
      why: 'Exact sampling with whole numbers only: the reason this Challenge draws its noise with integer coin flips and never from a floating-point random number.',
    },
  ],
} as const;

const EXHIBIT_READING: ReadingData = {
  papers: Object.fromEntries(Object.keys(SHORT_NAMES).map((key) => [key, paperFromList(key)])),
  exhibits: EXHIBIT_NOTES,
  labels: {},
};

export function withReading(id: keyof typeof EXHIBIT_NOTES, card: StudentExerciseCard): StudentExerciseCard {
  return withReadingNotes(EXHIBIT_READING, id, card);
}
