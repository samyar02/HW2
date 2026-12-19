import type { ClozeSource } from '../types';
import { reconcileCloze } from './cloze';
import { deleteCard } from './collection';
import type { Collection } from './collection';

export function saveClozeSource(collection: Collection, source: ClozeSource, now: number): Collection | string {
  const sources = collection.clozeSources ?? [];
  const old = sources.find((item) => item.id === source.id);
  if (!collection.decks.some(({ id }) => id === source.deckId) || (old && old.deckId !== source.deckId)) {
    return 'دستهٔ متن جای خالی در دسترس نیست.';
  }
  const oldIds = new Set(old?.blankCardIds);
  const existing = collection.cards.filter((card) => oldIds.has(card.id));
  if (collection.cards.some((card) => !oldIds.has(card.id) && source.blankCardIds.includes(card.id))) {
    return 'شناسهٔ کارت جای خالی تکراری است.';
  }
  const result = reconcileCloze(source.text, source.blankCardIds, existing, source.deckId, now);
  if (typeof result === 'string') return result;
  const next = result.removedIds.reduce((state, id) => deleteCard(state, source.deckId, id), collection);
  const updates = new Map(result.cards.map((card) => [card.id, card]));
  return {
    ...next,
    cards: [...next.cards.map((card) => updates.get(card.id) ?? card), ...result.cards.filter((card) => !oldIds.has(card.id))],
    clozeSources: old ? sources.map((item) => item.id === source.id ? source : item) : [...sources, source],
  };
}

export function deleteClozeSource(collection: Collection, source: ClozeSource): Collection {
  const next = source.blankCardIds.reduce((state, id) => deleteCard(state, source.deckId, id), collection);
  return { ...next, clozeSources: (collection.clozeSources ?? []).filter(({ id }) => id !== source.id) };
}
