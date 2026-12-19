import type { StudySession } from '../types';
import type { Collection } from './collection';
import { getDueCards, reviewCard } from './scheduling';
import type { IntervalUnit } from './scheduling';

export function getStudyAvailability(collection: Collection, deckId: string, now: number) {
  if (!collection.decks.some((deck) => deck.id === deckId)) return { kind: 'missing' } as const;
  const cards = collection.cards.filter((card) => card.deckId === deckId);
  if (!cards.length) return { kind: 'empty' } as const;
  const due = getDueCards(cards, now);
  if (due.length) return { kind: 'ready', due } as const;
  const nextReviewAt = cards.reduce((earliest, card) => Math.min(earliest, card.nextReviewAt), Infinity);
  return { kind: 'upcoming', nextReviewAt } as const;
}

export function startStudy(collection: Collection, deckId: string, now: number, isTimed = false): Collection | string {
  if (collection.unfinishedSession) return 'Resume or end the unfinished session first.';
  const availability = getStudyAvailability(collection, deckId, now);
  if (availability.kind === 'missing') return 'Select an available deck.';
  if (availability.kind === 'empty') return 'This deck has no cards.';
  if (availability.kind === 'upcoming') return 'No cards are due yet.';

  return {
    ...collection,
    unfinishedSession: {
      deckId, cardIds: availability.due.map((card) => card.id), currentIndex: 0,
      isAnswerVisible: false, isTimed, startedAt: now,
      correctCount: 0, incorrectCount: 0, timeoutCount: 0, changedBoxCount: 0,
    },
  };
}

export function currentStudyCard(collection: Collection, session: StudySession) {
  const id = session.cardIds[session.currentIndex];
  return collection.cards.find((card) => card.id === id && card.deckId === session.deckId);
}

export function studyProgress(session: StudySession) {
  const answered = session.correctCount + session.incorrectCount;
  // Deleted cards leave the queue, while previously recorded grades remain in the tally.
  return { answered, total: answered + (session.cardIds.length - session.currentIndex) };
}

export function revealAnswer(collection: Collection, expected: StudySession): Collection | string {
  if (collection.unfinishedSession !== expected) return 'This study card has changed.';
  if (expected.isAnswerVisible || !currentStudyCard(collection, expected)) {
    return 'This answer cannot be revealed.';
  }
  return { ...collection, unfinishedSession: { ...expected, isAnswerVisible: true } };
}

export function gradeStudy(
  collection: Collection,
  expected: StudySession,
  correct: boolean,
  unit: IntervalUnit,
  now: number,
  deadline?: number,
) {
  if (collection.unfinishedSession !== expected) return 'This study card has changed.';
  if (expected.isTimed && deadline === undefined) return 'This timed card has no deadline.';
  const timedOut = expected.isTimed && deadline !== undefined && now >= deadline;
  if (!timedOut && !expected.isAnswerVisible) return 'Reveal the answer before grading.';
  const card = currentStudyCard(collection, expected);
  if (!card) return 'This study card is unavailable.';

  const knewAnswer = correct && !timedOut;
  const answeredAt = timedOut ? deadline : now;
  const reviewed = reviewCard(card, knewAnswer, answeredAt, unit);
  const progress: StudySession = {
    ...expected,
    currentIndex: expected.currentIndex + 1,
    isAnswerVisible: false,
    correctCount: expected.correctCount + Number(knewAnswer),
    incorrectCount: expected.incorrectCount + Number(!knewAnswer),
    timeoutCount: expected.timeoutCount + Number(timedOut),
    changedBoxCount: expected.changedBoxCount + Number(card.box !== reviewed.box),
  };
  const finished = progress.currentIndex === progress.cardIds.length;
  return {
    collection: {
      ...collection,
      cards: collection.cards.map((item) => item.id === reviewed.id ? reviewed : item),
      unfinishedSession: finished ? null : progress,
    },
    completed: finished ? progress : null,
    answeredAt,
    history: !finished && !expected.isTimed ? {
      cardId: card.id,
      before: { session: expected, schedule: { box: card.box, nextReviewAt: card.nextReviewAt } },
      after: { session: progress, schedule: { box: reviewed.box, nextReviewAt: reviewed.nextReviewAt } },
    } : null,
  };
}

export function endStudy(collection: Collection, expected: StudySession): Collection | string {
  if (collection.unfinishedSession !== expected) return 'This study session has changed.';
  return { ...collection, unfinishedSession: null };
}
