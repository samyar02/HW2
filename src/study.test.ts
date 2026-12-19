import { expect, test } from 'vitest';
import type { Flashcard } from '../types';
import type { Collection } from './collection';
import { endStudy, getStudyAvailability, gradeStudy, revealAnswer, startStudy, studyProgress } from './study';

const now = 1_700_000_000_000;

function card(id: string, nextReviewAt: number, deckId = 'a', box: Flashcard['box'] = 1): Flashcard {
  return { id, deckId, question: id, answer: 'Answer', box, nextReviewAt };
}

const library: Collection = {
  decks: [{ id: 'a', name: 'Algebra' }, { id: 'b', name: 'Biology' }],
  cards: [card('equal', now), card('future', now + 100), card('oldest', now - 1), card('other', now, 'b')],
  unfinishedSession: null,
};

function requireResult<T>(result: T | string): T {
  if (typeof result === 'string') throw new Error(result);
  return result;
}

function active(collection: Collection) {
  const session = collection.unfinishedSession;
  if (!session) throw new Error('Expected an unfinished session.');
  return session;
}

test('starts with an ordered, deck-scoped queue that excludes future and newly added cards', () => {
  const started = requireResult(startStudy(library, 'a', now));
  const session = active(started);
  expect(session.cardIds).toEqual(['oldest', 'equal']);
  const changedCards = { ...started, cards: [...started.cards, card('new', now)] };
  const revealed = requireResult(revealAnswer(changedCards, session));
  const result = requireResult(gradeStudy(revealed, active(revealed), true, 'days', now + 200));
  expect(result.collection.unfinishedSession).toMatchObject({
    cardIds: ['oldest', 'equal'], currentIndex: 1, isAnswerVisible: false,
  });
  expect(startStudy(started, 'b', now)).toBe('Resume or end the unfinished session first.');
  expect(library.unfinishedSession).toBeNull();
});

test('distinguishes an empty deck, an unavailable deck, and the nearest upcoming time', () => {
  expect(getStudyAvailability(library, 'missing', now)).toEqual({ kind: 'missing' });
  expect(getStudyAvailability({ ...library, cards: [] }, 'a', now)).toEqual({ kind: 'empty' });
  const upcoming = { ...library, cards: [card('later', now + 500), card('nearest', now + 100), card('other', now, 'b')] };
  expect(getStudyAvailability(upcoming, 'a', now)).toEqual({ kind: 'upcoming', nextReviewAt: now + 100 });
  expect(startStudy(upcoming, 'a', now)).toBe('No cards are due yet.');
});

test('requires reveal, rejects stale grades, and completes with exactly one grade per card', () => {
  const started = requireResult(startStudy(library, 'a', now));
  const hidden = active(started);
  expect(gradeStudy(started, hidden, true, 'minutes', now)).toBe('Reveal the answer before grading.');

  const revealed = requireResult(revealAnswer(started, hidden));
  const first = requireResult(gradeStudy(revealed, active(revealed), true, 'minutes', now));
  const afterFirst = first.collection;
  expect(gradeStudy(afterFirst, active(revealed), true, 'minutes', now)).toBe('This study card has changed.');
  expect(afterFirst.cards.find(({ id }) => id === 'oldest')).toMatchObject({ box: 2, nextReviewAt: now + 120_000 });
  expect(afterFirst.cards.find(({ id }) => id === 'equal')).toEqual(library.cards[0]);

  const secondReveal = requireResult(revealAnswer(afterFirst, active(afterFirst)));
  const last = requireResult(gradeStudy(secondReveal, active(secondReveal), false, 'minutes', now + 10));
  expect(last.collection.cards.find(({ id }) => id === 'equal')).toMatchObject({ box: 1, nextReviewAt: now + 60_010 });
  expect(last.collection.unfinishedSession).toBeNull();
  expect(last.completed).toMatchObject({ correctCount: 1, incorrectCount: 1, changedBoxCount: 1 });
  if (!last.completed) throw new Error('Expected completed results.');
  expect(studyProgress(last.completed)).toEqual({ answered: 2, total: 2 });
  expect(gradeStudy(last.collection, active(secondReveal), false, 'minutes', now)).toBe('This study card has changed.');
});

test('ending after reveal clears only the session and leaves unanswered cards intact', () => {
  const started = requireResult(startStudy(library, 'a', now));
  const revealed = requireResult(revealAnswer(started, active(started)));
  const ended = requireResult(endStudy(revealed, active(revealed)));
  expect(ended.unfinishedSession).toBeNull();
  expect(ended.cards).toEqual(library.cards);
  expect(studyProgress(active(revealed))).toEqual({ answered: 0, total: 2 });
});

test('box 5 correct and box 1 incorrect reschedule without counting as box changes', () => {
  const collection = { ...library, cards: [card('top', now - 1, 'a', 5), card('bottom', now)] };
  const started = requireResult(startStudy(collection, 'a', now));
  const revealed = requireResult(revealAnswer(started, active(started)));
  const first = requireResult(gradeStudy(revealed, active(revealed), true, 'minutes', now));
  const next = requireResult(revealAnswer(first.collection, active(first.collection)));
  const last = requireResult(gradeStudy(next, active(next), false, 'minutes', now));
  expect(last.completed).toMatchObject({ correctCount: 1, incorrectCount: 1, changedBoxCount: 0 });
  expect(last.collection.cards).toMatchObject([
    { box: 5, nextReviewAt: now + 960_000 }, { box: 1, nextReviewAt: now + 60_000 },
  ]);
});
