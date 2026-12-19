import { expect, test } from 'vitest';
import type { Flashcard } from '../types';
import { advanceQuiz, startQuiz, submitQuiz } from './quiz';

const card: Flashcard = {
  id: 'one', deckId: 'd', question: 'Question', answer: '  New York\n', box: 4, nextReviewAt: 123,
};

test.each([
  ['\tNew York ', true],
  ['new York', false],
  ['New  York', false],
  ['New\nYork', false],
  ['   ', false],
] as const)('grades %j with trim-only equality', (submitted, correct) => {
  const quiz = startQuiz([card], 'd');
  if (!quiz) throw new Error('Expected quiz');
  expect(submitQuiz(quiz, 0, submitted).answers).toEqual([
    { card: { id: 'one', question: 'Question', answer: '  New York\n' }, submitted, correct },
  ]);
});

test('rejects empty decks, premature advance, duplicate submission and stale actions', () => {
  expect(startQuiz([card], 'empty')).toBeNull();
  const quiz = startQuiz([card, { ...card, id: 'two' }], 'd');
  if (!quiz) throw new Error('Expected quiz');
  expect(advanceQuiz(quiz, 0)).toBe(quiz);
  const answered = submitQuiz(quiz, 0, 'New York');
  expect(submitQuiz(answered, 0, 'changed')).toBe(answered);
  const next = advanceQuiz(answered, 0);
  expect(advanceQuiz(next, 0)).toBe(next);
  expect(submitQuiz(next, 0, 'stale event')).toBe(next);
  expect(card).toMatchObject({ box: 4, nextReviewAt: 123 });
});
