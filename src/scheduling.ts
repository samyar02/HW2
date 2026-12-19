import type { Flashcard } from '../types';

const milliseconds = { days: 86_400_000, minutes: 60_000 };
export type IntervalUnit = keyof typeof milliseconds;

const nextBox: Record<Flashcard['box'], Flashcard['box']> = {
  1: 2, 2: 3, 3: 4, 4: 5, 5: 5,
};
const intervals: Record<Flashcard['box'], number> = {
  1: 1, 2: 2, 3: 4, 4: 8, 5: 16,
};

export function reviewCard(
  card: Readonly<Flashcard>,
  correct: boolean,
  answeredAt: number,
  unit: IntervalUnit,
): Flashcard {
  const box = correct ? nextBox[card.box] : 1;
  return { ...card, box, nextReviewAt: answeredAt + intervals[box] * milliseconds[unit] };
}

export function isDue(card: Pick<Flashcard, 'nextReviewAt'>, now: number) {
  return card.nextReviewAt <= now;
}

export function getDueCards(cards: readonly Flashcard[], now: number) {
  return cards.filter((card) => isDue(card, now)).sort((a, b) => {
    const timeDifference = a.nextReviewAt - b.nextReviewAt;
    if (timeDifference !== 0) return timeDifference;
    if (a.id < b.id) return -1;
    return a.id > b.id ? 1 : 0;
  });
}
