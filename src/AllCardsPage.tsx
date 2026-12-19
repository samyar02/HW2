import { useEffect, useState } from 'react';
import { filterCards } from './cardSearch';
import type { DueFilter } from './cardSearch';
import type { Collection } from './collection';
import { deckCardsHref } from './navigation';
import { isDue } from './scheduling';

export function AllCardsPage({ cards, decks }: Pick<Collection, 'cards' | 'decks'>) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<DueFilter>('all');
  const [now, setNow] = useState(Date.now);
  const nextReviewAt = cards.reduce(
    (earliest, card) => isDue(card, now) ? earliest : Math.min(earliest, card.nextReviewAt),
    Infinity,
  );

  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const timer = Number.isFinite(nextReviewAt)
      ? window.setTimeout(refresh, Math.min(2_147_483_647, Math.max(0, nextReviewAt - Date.now())))
      : undefined;
    window.addEventListener('focus', refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [nextReviewAt, now]);

  if (!cards.length) {
    return <p>هنوز کارتی ندارید. برای افزودن کارت یکی از <a href="#/decks">دسته‌ها</a> to add flashcards.</p>;
  }

  const matches = filterCards(cards, query, filter, now);
  const decksById = new Map(decks.map((deck) => [deck.id, deck]));
  const hasControls = query !== '' || filter !== 'all';
  return (
    <>
      <div className="collection-form">
        <label htmlFor="card-search">جست‌وجو در پرسش‌ها و پاسخ‌ها</label>
        <input id="card-search" type="search" dir="auto" value={query} onChange={(event) => setQuery(event.target.value)} />
        <label htmlFor="review-filter">وضعیت مرور</label>
        <select id="review-filter" value={filter} onChange={(event) => {
          const value = event.target.value;
          if (value === 'all' || value === 'due' || value === 'not-due') setFilter(value);
        }}>
          <option value="all">همه</option>
          <option value="due">آمادهٔ مرور</option>
          <option value="not-due">موعد نرسیده</option>
        </select>
        <div className="actions">
          <button type="button" disabled={!hasControls} onClick={() => { setQuery(''); setFilter('all'); }}>
            پاک کردن جست‌وجو و فیلترها
          </button>
        </div>
      </div>
      <p role="status">{matches.length
        ? `نمایش ${matches.length} از ${cards.length} کارت`
        : 'کارتی پیدا نشد. فیلترها را پاک کنید یا عبارت دیگری بنویسید.'}</p>
      {matches.length > 0 && (
        <ul className="collection-list" aria-label="کارت‌ها">
          {matches.map((card) => {
            const deck = decksById.get(card.deckId);
            const review = new Date(card.nextReviewAt);
            return (
              <li key={card.id} className="collection-item">
                <h2 className="card-text" dir="auto">{card.question}</h2>
                <p className="card-text" dir="auto">{card.answer}</p>
                <p>دسته: {deck && <a href={deckCardsHref(deck.id)} dir="auto">{deck.name}</a>}</p>
                <p>جعبهٔ {card.box} · {isDue(card, now) ? 'آمادهٔ مرور' : 'موعد نرسیده'}</p>
                <p>زمان مرور: <time dateTime={review.toISOString()}>{review.toLocaleString('fa-IR')}</time></p>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
