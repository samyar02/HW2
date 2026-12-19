import { persianMessage } from './persian';
import { useEffect, useRef, useState } from 'react';
import type { StudySession } from '../types';
import type { Collection } from './collection';
import type { Snapshot } from './snapshot';
import { ResultsPanel } from './ResultsPanel';
import { ReviewCard } from './ReviewCard';
import { TimedReview } from './TimedReview';
import { finishStudyResult } from './studyResults';
import type { StudyResult } from './studyResults';
import { restoreGrade } from './studyHistory';
import type { GradeHistory } from './studyHistory';
import {
  currentStudyCard, endStudy, getStudyAvailability, gradeStudy, revealAnswer, startStudy, studyProgress,
} from './study';

function StudyCounts({ session }: { session: StudySession }) {
  const { answered, total } = studyProgress(session);
  return (
    <div role="status">
      <p>{answered} پاسخ از {total} کارت</p>
      <p>{session.correctCount} درست · {session.incorrectCount} نادرست</p>
    </div>
  );
}

export function StudyPage({ snapshot, persist, visible, practicing }: {
  snapshot: Snapshot;
  persist: (snapshot: Snapshot, now: number) => string | undefined;
  visible: boolean;
  practicing: boolean;
}) {
  const [selectedId, setSelectedId] = useState('');
  const [now, setNow] = useState(Date.now);
  const [error, setError] = useState<string>();
  const [choosingDeck, setChoosingDeck] = useState(false);
  const [timed, setTimed] = useState(false);
  const [history, setHistory] = useState<{ entry: GradeHistory; action: 'undo' | 'redo' }>();
  const session = snapshot.unfinishedSession;
  const card = session && currentStudyCard(snapshot, session);
  const cardId = card ? card.id : undefined;
  const questionHeading = useRef<HTMLHeadingElement>(null);
  const restored = history && restoreGrade(snapshot, history.entry, history.action);

  useEffect(() => {
    if (visible && cardId) questionHeading.current?.focus();
  }, [cardId, visible]);

  function commit(result: Collection | string, now: number, lastStudyResult: StudyResult | null) {
    if (typeof result === 'string') return result;
    return persist({ ...snapshot, ...result, lastStudyResult }, now);
  }

  function start() {
    const time = Date.now();
    setNow(time);
    const result = startStudy(snapshot, selectedId, time, timed);
    if (typeof result === 'string') return;
    const failure = commit(result, time, null);
    setError(failure);
    if (!failure) {
      setHistory(undefined);
      setChoosingDeck(false);
    }
  }

  function grade(active: StudySession, correct: boolean, time: number, deadline?: number, endAfter = false) {
    const result = gradeStudy(snapshot, active, correct, snapshot.settings.intervalUnit, time, deadline);
    if (typeof result === 'string') {
      setError(result);
      return result;
    }
    const endingEarly = endAfter && result.collection.unfinishedSession;
    const summary = result.completed ? finishStudyResult(result.completed, result.answeredAt, false)
      : endingEarly ? finishStudyResult(endingEarly, time, true) : null;
    const collection = endingEarly ? { ...result.collection, unfinishedSession: null } : result.collection;
    const failure = commit(collection, time, summary);
    setError(failure);
    if (!failure) setHistory(result.history ? { entry: result.history, action: 'undo' } : undefined);
    return failure;
  }

  function end(active: StudySession, time = Date.now()) {
    const failure = commit(endStudy(snapshot, active), time, finishStudyResult(active, time, true));
    setError(failure);
    if (!failure) setHistory(undefined);
  }

  function applyHistory() {
    if (!history || !restored) return;
    const failure = commit(restored, Date.now(), null);
    setError(failure);
    if (!failure) setHistory({ entry: history.entry, action: history.action === 'undo' ? 'redo' : 'undo' });
  }

  let content;
  if (session) {
    const deck = snapshot.decks.find(({ id }) => id === session.deckId);
    const { answered, total } = studyProgress(session);
    const onReveal = () => setError(commit(revealAnswer(snapshot, session), Date.now(), null));
    const reviewProps = { position: answered + 1, total, revealed: session.isAnswerVisible, heading: questionHeading, onReveal };
    content = (
      <>
        <p>جلسهٔ ناتمام · {deck?.name}</p>
        <StudyCounts session={session} />
        {!card ? <p>کارت فعلی در دسترس نیست.</p> : session.isTimed ? (
          <TimedReview key={card.id} {...reviewProps} card={card} visible={visible} practicing={practicing}
            onEnd={(time) => end(session, time)}
            register={({ correct, at, deadline, endAfter }) => grade(session, correct, at, deadline, endAfter)} />
        ) : (
          <ReviewCard {...reviewProps} card={card} onGrade={(correct) => grade(session, correct, Date.now())} />
        )}
        {(!session.isTimed || !card) && <div className="actions study-controls">
          <button type="button" disabled={!restored || history?.action !== 'undo'} onClick={applyHistory}>واگرد پاسخ</button>
          <button type="button" disabled={!restored || history?.action !== 'redo'} onClick={applyHistory}>انجام دوباره</button>
          <button type="button" onClick={() => end(session)}>پایان مطالعه</button>
        </div>}
      </>
    );
  } else if (snapshot.lastStudyResult && !choosingDeck) {
    const result = snapshot.lastStudyResult;
    content = (
      <ResultsPanel result={result} deckAvailable={snapshot.decks.some(({ id }) => id === result.deckId)}
        onNewStudy={() => { setChoosingDeck(true); setNow(Date.now()); }} />
    );
  } else if (!snapshot.decks.length) {
    content = <p><a href="#/decks">برای شروع مطالعه یک دسته بسازید</a>.</p>;
  } else {
    const availability = getStudyAvailability(snapshot, selectedId, now);
    content = (
      <form className="collection-form" onSubmit={(event) => { event.preventDefault(); start(); }}>
        <label htmlFor="study-deck">دستهٔ مطالعه</label>
        <select id="study-deck" value={selectedId} onChange={(event) => {
          setSelectedId(event.currentTarget.value);
          setNow(Date.now());
          setError(undefined);
        }}>
          <option value="">انتخاب دسته</option>
          {snapshot.decks.map((deck) => <option key={deck.id} value={deck.id}>{deck.name}</option>)}
        </select>
        <label className="check-option"><input type="checkbox" checked={timed} onChange={(event) => setTimed(event.currentTarget.checked)} />
          مطالعهٔ زمان‌دار (۱۵ ثانیه برای هر کارت)
        </label>
        {availability.kind === 'empty' && <p>این دسته کارتی ندارد.</p>}
        {availability.kind === 'upcoming' && (
          <p>
            هنوز کارتی آمادهٔ مرور نیست. مرور بعدی <time dateTime={new Date(availability.nextReviewAt).toISOString()}>
              {new Date(availability.nextReviewAt).toLocaleString('fa-IR')}
            </time>.
          </p>
        )}
        {availability.kind === 'ready' && <p>{availability.due.length} آمادهٔ مرور</p>}
        <div className="actions">
          <button type="submit" disabled={availability.kind === 'missing' || availability.kind === 'empty'}>شروع مطالعه</button>
        </div>
      </form>
    );
  }

  return <>{content}{error && <p className="study-error" role="alert">{persianMessage(error)}</p>}</>;
}
