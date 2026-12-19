import type { Ref } from 'react';
import type { Flashcard } from '../types';

export function ReviewCard({ card, position, total, revealed, heading, disabled, onReveal, onGrade }: {
  card: Flashcard;
  position: number;
  total: number;
  revealed: boolean;
  heading: Ref<HTMLHeadingElement>;
  disabled?: boolean;
  onReveal: () => void;
  onGrade: (correct: boolean) => void;
}) {
  return (
    <section className="collection-item review-card" aria-label="کارت فعلی">
      <p>کارت {position} از {total}</p>
      <h2 className="card-text" ref={heading} tabIndex={-1} dir="auto">{card.question}</h2>
      {revealed ? (
        <>
          <p className="card-text" dir="auto">{card.answer}</p>
          <div className="actions">
            <button className="primary-action" type="button" lang="fa" disabled={disabled} onClick={() => onGrade(true)}>بلد بودم</button>
            <button type="button" lang="fa" disabled={disabled} onClick={() => onGrade(false)}>بلد نبودم</button>
          </div>
        </>
      ) : (
        <div className="actions">
          <button className="primary-action" type="button" disabled={disabled} onClick={onReveal}>نمایش پاسخ</button>
        </div>
      )}
    </section>
  );
}
