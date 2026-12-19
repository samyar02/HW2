import { expect, test } from 'vitest';
import type { Flashcard } from '../types';
import { saveCard } from './collection';
import { getDueCards, isDue, reviewCard } from './scheduling';

const now = 1_700_000_000_000;

function card(id: string, nextReviewAt: number, box: Flashcard['box'] = 1): Flashcard {
  return { id, deckId: 'deck', question: 'Question', answer: 'Answer', box, nextReviewAt };
}

// Each row gives the current box, the correct destination and interval, and
// the incorrect destination and interval, copied from the supplied table.
const reference: readonly [
  Flashcard['box'],
  Flashcard['box'], number,
  Flashcard['box'], number,
][] = [
  [1, 2, 2, 1, 1],
  [2, 3, 4, 1, 1],
  [3, 4, 8, 1, 1],
  [4, 5, 16, 1, 1],
  [5, 5, 16, 1, 1],
];

const units = [
  { unit: 'days', milliseconds: 86_400_000 },
  { unit: 'minutes', milliseconds: 60_000 },
] as const;

for (const { unit, milliseconds } of units) {
  test.each(reference)('correct from box %i in ' + unit, (from, destination, interval) => {
    const original = Object.freeze(card('reviewed', now - 60_000, from));
    const reviewed = reviewCard(original, true, now, unit);
    expect(reviewed).toEqual({ ...original, box: destination, nextReviewAt: now + interval * milliseconds });
    expect(reviewed).not.toBe(original);
    expect(original).toMatchObject({ box: from, nextReviewAt: now - 60_000 });
  });

  test.each(reference)('incorrect from box %i in ' + unit, (from, _correctBox, _correctInterval, destination, interval) => {
    const original = Object.freeze(card('reviewed', now - 60_000, from));
    const reviewed = reviewCard(original, false, now, unit);
    expect(reviewed).toEqual({ ...original, box: destination, nextReviewAt: now + interval * milliseconds });
    expect(reviewed).not.toBe(original);
    expect(original).toMatchObject({ box: from, nextReviewAt: now - 60_000 });
  });
}

test.each([
  ['overdue', now - 1, true],
  ['exactly due', now, true],
  ['future', now + 1, false],
] as const)('checks a card that is %s', (_description, nextReviewAt, expected) => {
  expect(isDue(card('one', nextReviewAt), now)).toBe(expected);
});

test('returns only due cards, oldest first, and breaks equal timestamps by card ID', () => {
  const cards = Object.freeze([
    Object.freeze(card('z', now - 1)),
    Object.freeze(card('future', now + 1)),
    Object.freeze(card('equal', now)),
    Object.freeze(card('b', now - 1)),
    Object.freeze(card('oldest', now - 10)),
  ]);
  expect(getDueCards(cards, now).map(({ id }) => id)).toEqual(['oldest', 'b', 'z', 'equal']);
  expect(getDueCards([...cards].reverse(), now).map(({ id }) => id)).toEqual(['oldest', 'b', 'z', 'equal']);
  expect(cards.map(({ id }) => id)).toEqual(['z', 'future', 'equal', 'b', 'oldest']);
  expect(cards.map(({ nextReviewAt }) => nextReviewAt)).toEqual([now - 1, now + 1, now, now - 1, now - 10]);
});

test('creates a card in box 1 that is immediately eligible', () => {
  const result = saveCard({
    decks: [{ id: 'deck', name: 'Deck' }],
    cards: [],
    unfinishedSession: null,
  }, 'deck', 'Q', 'A', { id: 'new', mode: 'create' }, now);
  if (typeof result === 'string') throw new Error(result);
  expect(getDueCards(result.cards, now - 1)).toEqual([]);
  expect(getDueCards(result.cards, now)).toEqual([
    { id: 'new', deckId: 'deck', question: 'Q', answer: 'A', box: 1, nextReviewAt: now },
  ]);
});
