import type { Flashcard } from '../types';
import { isDue } from './scheduling';

export type DueFilter = 'all' | 'due' | 'not-due';

function searchText(text: string) {
  // Arabic keyboard variants of Persian yeh and kaf should also match.
  return text.normalize('NFC').toLowerCase().replaceAll('ي', 'ی').replaceAll('ك', 'ک');
}

export function filterCards(cards: readonly Flashcard[], query: string, filter: DueFilter, now: number) {
  const search = searchText(query.trim());
  return cards.filter((card) => {
    if (filter !== 'all' && isDue(card, now) !== (filter === 'due')) return false;
    return !search || searchText(card.question).includes(search) || searchText(card.answer).includes(search);
  });
}
