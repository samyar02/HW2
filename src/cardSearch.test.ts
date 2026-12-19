import { expect, test } from 'vitest';
import type { Flashcard } from '../types';
import { filterCards } from './cardSearch';

const now = 1_700_000_000_000;

function card(id: string, question: string, answer: string, nextReviewAt: number): Flashcard {
  return { id, deckId: 'deck', question, answer, box: 1, nextReviewAt };
}

const cards = Object.freeze([
  Object.freeze(card('equal', 'CoPPer', 'Metal', now)),
  Object.freeze(card('future', 'Conductive element', 'COPPER', now + 1)),
  Object.freeze(card('persian', 'نماد شیمیایی چیست؟', 'مس یک فلز است', now - 1)),
]);

test('matches mixed-case English across both sides, including answer-only matches', () => {
  expect(filterCards(cards, ' cOpPeR ', 'all', now).map(({ id }) => id)).toEqual(['equal', 'future']);
  expect(filterCards(cards, 'conductive', 'all', now).map(({ id }) => id)).toEqual(['future']);
});

test('matches Persian questions and answers, including common keyboard variants', () => {
  expect(filterCards(cards, 'شیمیایی', 'all', now).map(({ id }) => id)).toEqual(['persian']);
  expect(filterCards(cards, 'يك فلز', 'due', now).map(({ id }) => id)).toEqual(['persian']);
});

test('combines search with due status and includes exact equality', () => {
  expect(filterCards(cards, 'copper', 'due', now).map(({ id }) => id)).toEqual(['equal']);
  expect(filterCards(cards, 'copper', 'not-due', now).map(({ id }) => id)).toEqual(['future']);
  expect(filterCards(cards, '', 'due', now).map(({ id }) => id)).toEqual(['equal', 'persian']);
  expect(filterCards(cards, '', 'due', now + 1)).toEqual(cards);
});

test('clearing both controls returns all original cards, in their original order', () => {
  const before = JSON.stringify(cards);
  expect(filterCards(cards, 'nothing matches', 'not-due', now)).toEqual([]);
  const restored = filterCards(cards, '', 'all', now);
  expect(restored).toEqual(cards);
  expect(restored[0]).toBe(cards[0]);
  expect(JSON.stringify(cards)).toBe(before);
});
