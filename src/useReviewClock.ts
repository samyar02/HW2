import { useEffect, useState } from 'react';
import type { Flashcard } from '../types';
import { isDue } from './scheduling';

export function useReviewClock(cards: readonly Flashcard[]) {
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

  return now;
}
