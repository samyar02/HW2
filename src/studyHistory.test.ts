import { expect, test } from 'vitest';
import type { Collection } from './collection';
import { gradeStudy } from './study';
import { restoreGrade } from './studyHistory';

test('undo and redo a box 5 correct grade without a box change or unrelated edits', () => {
  const session = {
    deckId: 'd', cardIds: ['a', 'b'], currentIndex: 0, isAnswerVisible: true, isTimed: false,
    startedAt: 1, correctCount: 0, incorrectCount: 0, changedBoxCount: 0, timeoutCount: 0,
  };
  const library: Collection = {
    decks: [{ id: 'd', name: 'Deck' }], unfinishedSession: session,
    cards: [
      { id: 'a', deckId: 'd', box: 5, nextReviewAt: 9, question: 'Q', answer: 'A' },
      { id: 'b', deckId: 'd', box: 1, nextReviewAt: 10, question: 'Q2', answer: 'A2' },
    ],
  };
  const grade = gradeStudy(library, session, true, 'minutes', 100);
  if (typeof grade === 'string' || !grade.history) throw new Error('Expected normal grade history');
  expect(grade.collection.unfinishedSession?.changedBoxCount).toBe(0);
  const restored = restoreGrade(grade.collection, grade.history, 'undo');
  expect(restored).toEqual(library);
  if (!restored) throw new Error('Expected restored collection');
  expect(restoreGrade(restored, grade.history, 'undo')).toBeNull();
  expect(restoreGrade(restored, grade.history, 'redo')).toEqual(grade.collection);
  expect(restored.cards[1]).toBe(library.cards[1]);
  const finalSession = { ...session, cardIds: ['a'] };
  const final = gradeStudy({ ...library, unfinishedSession: finalSession }, finalSession, true, 'minutes', 110);
  expect(final).toMatchObject({ history: null, collection: { unfinishedSession: null } });
});
