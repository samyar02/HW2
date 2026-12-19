import { expect, test } from 'vitest';
import { parseCloze, reconcileCloze } from './cloze';
import { filterCards } from './cardSearch';
import { countDeckCards } from './collection';
import { getDueCards } from './scheduling';

const now = 100;
const source = 'The capital of [[Iran]] is [[Tehran]].';
const iran = Object.freeze({ id: 'ir', deckId: 'd', question: 'old', answer: 'Iran', box: 3, nextReviewAt: 124 } as const);
const tehran = Object.freeze({ id: 'th', deckId: 'd', question: 'old', answer: 'Tehran', box: 5, nextReviewAt: 51 } as const);
const previous = Object.freeze([iran, tehran]);

test.each(['plain', '[[open', 'unmatched]]', '[[]]', '[[  ]]', '[[outer [[inner]] ]]'])('rejects invalid source %s', (text) => {
  expect(typeof parseCloze(text)).toBe('string');
  expect(typeof reconcileCloze(text, ['ir', 'th'], previous, 'd', now)).toBe('string');
});

test('hides just the target occurrence and preserves both review records', () => {
  expect(reconcileCloze(source, ['ir', 'th'], previous, 'd', now)).toEqual({
    cards: [
      { ...iran, question: 'The capital of […] is Tehran.' },
      { ...tehran, question: 'The capital of Iran is […].' },
    ],
    removedIds: [],
  });
});

test('inserts before two repeated answers and preserves their distinct schedules', () => {
  const otherIran = Object.freeze({ ...tehran, answer: 'Iran' });
  const result = reconcileCloze('Added [[Iran]], first [[Iran]], second [[Iran]].',
    ['new', 'ir', 'th'], [iran, otherIran], 'd', now);
  if (typeof result === 'string') throw new Error(result);
  expect(result.cards).toEqual([
    { id: 'new', deckId: 'd', question: 'Added […], first Iran, second Iran.', answer: 'Iran', box: 1, nextReviewAt: now },
    { ...iran, question: 'Added Iran, first […], second Iran.' },
    { ...otherIran, question: 'Added Iran, first Iran, second […].' },
  ]);
  expect(result.removedIds).toEqual([]);
  expect(countDeckCards(result.cards, 'd', now)).toEqual({ total: 3, due: 2 });
  expect(getDueCards(result.cards, now).map(({ id }) => id)).toEqual(['th', 'new']);
  expect(filterCards(result.cards, 'iran', 'all', now)).toEqual(result.cards);
});

test('reorders by ID, removes only omitted IDs, and requires fresh IDs for changed answers', () => {
  expect(reconcileCloze('[[Tehran]], then [[Iran]]', ['th', 'ir'], previous, 'd', now)).toEqual({
    cards: [{ ...tehran, question: '[…], then Iran' }, { ...iran, question: 'Tehran, then […]' }],
    removedIds: [],
  });
  expect(reconcileCloze('Only [[Tehran]]', ['th'], previous, 'd', now)).toEqual({
    cards: [{ ...tehran, question: 'Only […]' }], removedIds: ['ir'],
  });
  expect(typeof reconcileCloze('[[Shiraz]]', ['th'], previous, 'd', now)).toBe('string');
  expect(reconcileCloze('[[Shiraz]]', ['sh'], previous, 'd', now)).toEqual({
    cards: [{ id: 'sh', deckId: 'd', question: '[…]', answer: 'Shiraz', box: 1, nextReviewAt: now }],
    removedIds: ['ir', 'th'],
  });
  expect(previous).toEqual([iran, tehran]);
});
