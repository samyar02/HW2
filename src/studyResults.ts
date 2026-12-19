import type { StudySession } from '../types';
import { studyProgress } from './study';

export function finishStudyResult(session: StudySession, endedAt: number, endedEarly: boolean) {
  const { total } = studyProgress(session);
  return {
    deckId: session.deckId,
    endedEarly,
    isTimed: session.isTimed,
    total,
    correctCount: session.correctCount,
    incorrectCount: session.incorrectCount,
    changedBoxCount: session.changedBoxCount,
    timeoutCount: session.timeoutCount,
    durationMs: Math.max(0, endedAt - session.startedAt),
  };
}

export type StudyResult = ReturnType<typeof finishStudyResult>;

export function getResultStatistics(result: StudyResult) {
  // The recorded incorrect count already includes timed-out cards.
  const answered = result.correctCount + result.incorrectCount;
  return {
    answered,
    successPercent: answered > 0 ? Math.round((result.correctCount / answered) * 100) : 0,
    durationSeconds: Math.floor(result.durationMs / 1000),
    timeoutCount: result.isTimed ? result.timeoutCount : null,
  };
}
