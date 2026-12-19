import { expect, test } from 'vitest';
import { countDeckCards, deleteCard, deleteDeck, saveCard, saveDeck } from './collection';
import type { Collection } from './collection';

const now = 100;
const fixture: Collection = {
  decks: [{ id: 'a', name: 'Algebra' }, { id: 'b', name: 'Biology' }],
  cards: [
    { id: 'a1', deckId: 'a', question: 'Q', answer: 'A', box: 4, nextReviewAt: 101 },
    { id: 'a2', deckId: 'a', question: 'Q2', answer: 'A2', box: 1, nextReviewAt: now },
    { id: 'b1', deckId: 'b', question: 'Q3', answer: 'A3', box: 2, nextReviewAt: 99 },
  ],
  unfinishedSession: {
    deckId: 'a', cardIds: ['a1', 'a2'], currentIndex: 0, isAnswerVisible: true,
    isTimed: false, correctCount: 0, incorrectCount: 0, timeoutCount: 0, changedBoxCount: 0,
    startedAt: now,
  },
};

function saved(result: Collection | string) {
  if (typeof result === 'string') throw new Error(result);
  return result;
}

test('rejects empty names and normalized duplicates on create and edit', () => {
  const create = { id: 'c', mode: 'create' } as const;
  expect(saveDeck(fixture, '', create)).toBe('Enter a deck name.');
  expect(saveDeck(fixture, '  \t', create)).toBe('Enter a deck name.');
  expect(saveDeck(fixture, '  aLGEBRA  ', create)).toBe('A deck with this name already exists.');
  expect(saveDeck(fixture, ' BIOLOGY ', { id: 'a', mode: 'edit' })).toBe('A deck with this name already exists.');
  expect(saved(saveDeck(fixture, ' Physics ', create)).decks).toContainEqual({ id: 'c', name: 'Physics' });
  const renamed = saved(saveDeck(fixture, ' ALGEBRA ', { id: 'a', mode: 'edit' }));
  expect(renamed.decks[0]).toEqual({ id: 'a', name: 'ALGEBRA' });
  expect(renamed.cards).toEqual(fixture.cards);
});

test('derives counts within a deck and includes cards due exactly now', () => {
  expect(countDeckCards(fixture.cards, 'a', now)).toEqual({ total: 2, due: 1 });
  expect(countDeckCards(fixture.cards, 'a', now - 1)).toEqual({ total: 2, due: 0 });
  expect(countDeckCards(fixture.cards, 'a', now + 1)).toEqual({ total: 2, due: 2 });
  expect(countDeckCards(fixture.cards, 'missing', now)).toEqual({ total: 0, due: 0 });
});

test('deletes only the selected deck and cascades to its cards and session', () => {
  const next = deleteDeck(fixture, 'a');
  expect(next.decks.map((deck) => deck.id)).toEqual(['b']);
  expect(next.cards.map((card) => card.id)).toEqual(['b1']);
  expect(next.unfinishedSession).toBeNull();
  expect(deleteDeck(fixture, 'b').unfinishedSession).toEqual(fixture.unfinishedSession);
});

test('rejects blank sides, invalid decks, and duplicate IDs and creates an immediately due card', () => {
  const create = { id: 'new', mode: 'create' } as const;
  expect(saveCard(fixture, 'a', ' \t', 'A', create, now)).toBe('Enter a question.');
  expect(saveCard(fixture, 'a', 'Q', ' \n', create, now)).toBe('Enter an answer.');
  expect(saveCard(fixture, 'unknown', 'Q', 'A', create, now)).toBe('This deck no longer exists.');
  expect(saveCard(fixture, 'a', 'Q', 'A', { id: 'b1', mode: 'create' }, now)).toBe('This card ID is already in use.');
  expect(saved(saveCard(fixture, 'a', 'Q', 'A', create, now)).cards.at(-1)).toEqual({
    id: 'new', deckId: 'a', question: 'Q', answer: 'A', box: 1, nextReviewAt: now,
  });
});

test('preserves card identity and review progress on edits and rejects editing through another deck', () => {
  const edit = { id: 'a1', mode: 'edit' } as const;
  expect(saveCard(fixture, 'b', 'New Q', 'New A', edit, now)).toBe('This card no longer exists in this deck.');
  expect(saved(saveCard(fixture, 'a', 'New Q', 'New A', edit, now)).cards[0]).toEqual({
    id: 'a1', deckId: 'a', question: 'New Q', answer: 'New A', box: 4, nextReviewAt: 101,
  });
});

test('removes a deleted current card from the queue and hides the next answer', () => {
  expect(deleteCard(fixture, 'b', 'a1')).toBe(fixture);
  const next = deleteCard(fixture, 'a', 'a1');
  expect(next.cards.map((card) => card.id)).toEqual(['a2', 'b1']);
  expect(next.unfinishedSession).toMatchObject({
    cardIds: ['a2'], currentIndex: 0, isAnswerVisible: false,
  });
  expect(deleteCard(next, 'a', 'a2').unfinishedSession).toBeNull();
});

test('preserves the current card and the grade tally when a completed card is deleted', () => {
  const session = fixture.unfinishedSession;
  if (!session) throw new Error('Expected an unfinished session.');
  const collection = {
    ...fixture,
    unfinishedSession: { ...session, currentIndex: 1, correctCount: 1 },
  };
  expect(deleteCard(collection, 'a', 'a1').unfinishedSession).toMatchObject({
    cardIds: ['a2'], currentIndex: 0, correctCount: 1, isAnswerVisible: true,
  });
});
