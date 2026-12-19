import type { Flashcard, StudySession } from '../types';
import type { Collection } from './collection';

type Schedule = Pick<Flashcard, 'box' | 'nextReviewAt'>;
type Checkpoint = { session: StudySession; schedule: Schedule };

export type GradeHistory = {
  cardId: string;
  before: Checkpoint;
  after: Checkpoint;
};

function sameProgress(actual: StudySession, expected: StudySession) {
  return actual.deckId === expected.deckId && actual.startedAt === expected.startedAt
    && actual.currentIndex === expected.currentIndex && actual.correctCount === expected.correctCount
    && actual.incorrectCount === expected.incorrectCount && actual.changedBoxCount === expected.changedBoxCount
    && actual.timeoutCount === expected.timeoutCount && actual.cardIds.length === expected.cardIds.length
    && actual.cardIds.every((id, index) => id === expected.cardIds[index]);
}

export function restoreGrade(collection: Collection, history: GradeHistory, action: 'undo' | 'redo') {
  const from = action === 'undo' ? history.after : history.before;
  const to = action === 'undo' ? history.before : history.after;
  const session = collection.unfinishedSession;
  if (!session || session.isTimed || !sameProgress(session, from.session)) return null;
  const card = collection.cards.find(({ id }) => id === history.cardId);
  if (!card || card.deckId !== session.deckId || card.box !== from.schedule.box
    || card.nextReviewAt !== from.schedule.nextReviewAt) return null;
  return {
    ...collection,
    cards: collection.cards.map((item) => item.id === card.id ? { ...item, ...to.schedule } : item),
    unfinishedSession: to.session,
  };
}
