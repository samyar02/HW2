import { expect, test } from 'vitest';
import type { StudySession } from '../types';
import { finishStudyResult, getResultStatistics } from './studyResults';

const start = 1_000;
const queue = ['a', 'b', 'c', 'd'];

test.each([
  { name: 'zero', correct: 0, wrong: 0, timedOut: 0, changed: 0, early: true, end: 1000, percent: 0, answered: 0, seconds: 0 },
  { name: 'mixed', correct: 3, wrong: 1, timedOut: 0, changed: 3, early: false, end: 64_999, percent: 75, answered: 4, seconds: 63 },
  { name: 'all correct', correct: 4, wrong: 0, timedOut: 0, changed: 3, early: false, end: 6000, percent: 100, answered: 4, seconds: 5 },
  { name: 'all wrong', correct: 0, wrong: 4, timedOut: 0, changed: 2, early: false, end: 9000, percent: 0, answered: 4, seconds: 8 },
  { name: 'early exit', correct: 1, wrong: 1, timedOut: 1, changed: 1, early: true, end: 16_000, percent: 50, answered: 2, seconds: 15 },
])('calculates results for $name', ({ correct, wrong, timedOut, changed, early, end, percent, answered, seconds }) => {
  const session: StudySession = {
    deckId: 'deck', cardIds: queue, currentIndex: answered, isAnswerVisible: false,
    isTimed: timedOut > 0, correctCount: correct, incorrectCount: wrong,
    timeoutCount: timedOut, changedBoxCount: changed, startedAt: start,
  };
  const result = finishStudyResult(session, end, early);
  expect(result).toMatchObject({
    endedEarly: early, total: 4, correctCount: correct, incorrectCount: wrong, changedBoxCount: changed,
  });
  expect(getResultStatistics(result)).toEqual({
    answered, successPercent: percent, durationSeconds: seconds, timeoutCount: timedOut || null,
  });
});
