import { useEffect, useRef } from 'react';
import { deckCardsHref } from './navigation';
import { getResultStatistics } from './studyResults';
import type { StudyResult } from './studyResults';

function formatDuration(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const parts = [];
  if (hours) parts.push(`${hours} ساعت`);
  if (minutes) parts.push(`${minutes} دقیقه`);
  parts.push(`${seconds % 60} ثانیه`);
  return parts.join(' ');
}

export function ResultsPanel({ result, deckAvailable, onNewStudy }: {
  result: StudyResult;
  deckAvailable: boolean;
  onNewStudy: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const { answered, successPercent, durationSeconds, timeoutCount } = getResultStatistics(result);

  useEffect(() => { heading.current?.focus(); }, []);

  return (
    <section aria-labelledby="study-results-heading">
      <h2 id="study-results-heading" ref={heading} tabIndex={-1}>
        {result.endedEarly ? 'مطالعه زودتر پایان یافت' : 'مطالعه کامل شد'}
      </h2>
      <p>{answered} پاسخ از {result.total} کارت</p>
      <p>{result.correctCount} درست · {result.incorrectCount} نادرست</p>
      <dl className="study-results">
        <div><dt>درصد موفقیت</dt><dd>{successPercent}%</dd></div>
        <div><dt>مدت مطالعه</dt><dd>{formatDuration(durationSeconds)}</dd></div>
        <div><dt>کارت‌های جابه‌جا شده</dt><dd>{result.changedBoxCount}</dd></div>
        {timeoutCount !== null && <div><dt>پایان زمان</dt><dd>{timeoutCount}</dd></div>}
      </dl>
      <div className="actions">
        {deckAvailable && <a href={deckCardsHref(result.deckId)}>بازگشت به دسته</a>}
        <a href="#/decks">بازگشت به دسته‌ها</a>
        <button type="button" onClick={onNewStudy}>مطالعهٔ تازه</button>
      </div>
    </section>
  );
}
