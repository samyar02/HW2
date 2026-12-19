import { useEffect, useRef, useState } from 'react';
import type { Deck, Flashcard } from '../types';
import { advanceQuiz, startQuiz, submitQuiz } from './quiz';
import type { Quiz } from './quiz';

export function QuizPage({ decks, cards }: { decks: readonly Deck[]; cards: readonly Flashcard[] }) {
  const [deckId, setDeckId] = useState('');
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const card = quiz?.cards[quiz.index];
  const answer = quiz?.answers[quiz.index];
  const index = quiz?.index;
  const answered = Boolean(answer);

  useEffect(() => {
    if (index !== undefined) heading.current?.focus();
  }, [index, answered]);

  if (!quiz) {
    if (!decks.length) return <p>برای تمرین، ابتدا در <a href="#/decks">دسته‌ها</a> یک دسته بسازید.</p>;
    const empty = Boolean(deckId) && !cards.some((item) => item.deckId === deckId);
    return (
      <form className="collection-form" onSubmit={(event) => {
        event.preventDefault();
        setQuiz((current) => current ?? startQuiz(cards, deckId));
      }}>
        <label htmlFor="quiz-deck">دستهٔ تمرین</label>
        <select id="quiz-deck" value={deckId} onChange={(event) => setDeckId(event.target.value)}>
          <option value="">انتخاب دسته</option>
          {decks.map((deck) => <option key={deck.id} value={deck.id}>{deck.name}</option>)}
        </select>
        {empty && <p role="status">این دسته کارتی برای تمرین ندارد.</p>}
        <div className="actions"><button type="submit" disabled={!deckId || empty}>شروع تمرین</button></div>
      </form>
    );
  }

  if (!card) {
    const mistakes = quiz.answers.filter((item) => !item.correct);
    return (
      <section>
        <h2 tabIndex={-1} ref={heading}>نتیجهٔ تمرین</h2>
        <p>{quiz.answers.length - mistakes.length} درست · {mistakes.length} نادرست</p>
        {mistakes.length > 0 && (
          <ul className="collection-list" aria-label="پاسخ‌های نادرست">
            {mistakes.map((item) => (
              <li className="collection-item" key={item.card.id}>
                <h3 className="card-text" dir="auto">{item.card.question}</h3>
                <dl>
                  <dt>پاسخ شما</dt><dd className="card-text" dir="auto">{item.submitted.trim() ? item.submitted : 'بدون پاسخ'}</dd>
                  <dt>پاسخ درست</dt><dd className="card-text" dir="auto">{item.card.answer}</dd>
                </dl>
              </li>
            ))}
          </ul>
        )}
        <div className="actions study-controls">
          <button type="button" onClick={() => setQuiz(null)}>تمرین تازه</button>
        </div>
      </section>
    );
  }

  return (
    <section className="collection-item review-card" aria-label="کارت تمرین">
      <p>کارت {quiz.index + 1} از {quiz.cards.length}</p>
      <h2 className="card-text" dir="auto" tabIndex={-1} ref={answer ? undefined : heading}>{card.question}</h2>
      {answer ? (
        <>
          <h3 tabIndex={-1} ref={heading}>{answer.correct ? 'پاسخ درست بود' : 'پاسخ نادرست بود'}</h3>
          <p>پاسخ درست</p>
          <p className="card-text" dir="auto">{card.answer}</p>
          <div className="actions"><button type="button" className="primary-action" onClick={() =>
            setQuiz((current) => current && advanceQuiz(current, quiz.index))}>
            {quiz.index + 1 === quiz.cards.length ? 'دیدن نتیجه' : 'کارت بعدی'}
          </button></div>
        </>
      ) : (
        <form className="collection-form" key={card.id} onSubmit={(event) => {
          event.preventDefault();
          const submitted = new FormData(event.currentTarget).get('answer');
          if (typeof submitted === 'string') setQuiz((current) => current && submitQuiz(current, quiz.index, submitted));
        }}>
          <label htmlFor="quiz-answer">پاسخ شما</label>
          <textarea id="quiz-answer" name="answer" dir="auto" />
          <div className="actions"><button className="primary-action" type="submit">ثبت پاسخ</button></div>
        </form>
      )}
    </section>
  );
}
