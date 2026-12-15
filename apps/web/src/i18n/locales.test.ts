import { describe, expect, it } from 'vitest';
import en from './locales/en.json';
import hi from './locales/hi.json';
import bn from './locales/bn.json';

type Tree = { [k: string]: string | Tree };
const flat = (o: Tree, p = ''): [string, string][] =>
  Object.entries(o).flatMap(([k, v]) =>
    typeof v === 'string' ? [[p + k, v] as [string, string]] : flat(v, `${p}${k}.`),
  );
const placeholders = (s: string) => [...s.matchAll(/{{\s*(\w+)\s*}}/g)].map((m) => m[1]).sort();

/** Sections that must be fully translated (navbar, hero, search, cards, wizard headings and buttons). */
const REQUIRED = [
  'nav',
  'hero',
  'search',
  'card',
  'commute',
  'type',
  'gender',
  'space',
  'sharing',
  'sort',
  'filters',
  'listProperty',
];
const WIZARD = [
  'saveExit',
  'back',
  'next',
  'publish',
  'saveChanges',
  'stepOf',
  ...[1, 2, 3, 4, 5, 6].flatMap((n) => [`step${n}.title`, `step${n}.intro`]),
];

describe.each([
  ['hi', hi as Tree],
  ['bn', bn as Tree],
])('%s translations', (_lng, tr) => {
  const trMap = new Map(flat(tr));
  const enMap = new Map(flat(en as Tree));

  it('cover the required sections', () => {
    const needed = [...enMap.keys()]
      .filter((k) => REQUIRED.includes(k.split('.')[0]!))
      .concat(WIZARD.map((k) => `wizard.${k}`));
    expect(needed.filter((k) => !trMap.has(k))).toEqual([]);
  });

  it('keep the same placeholders as English and add no unknown keys', () => {
    for (const [k, v] of trMap) {
      expect(enMap.has(k), `unknown key ${k}`).toBe(true);
      expect(placeholders(v), k).toEqual(placeholders(enMap.get(k)!));
    }
  });
});
