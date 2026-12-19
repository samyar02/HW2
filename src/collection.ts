import type { ClozeSource, Deck, Flashcard, UnfinishedSession } from '../types';
import { isDue } from './scheduling';

export type Collection = {
  decks: Deck[];
  cards: Flashcard[];
  unfinishedSession: UnfinishedSession;
  clozeSources?: ClozeSource[];
};

type Edit = { id: string; mode: 'create' | 'edit' };

export function normalizeDeckName(name: string) {
  return name.trim().toLowerCase();
}

export function saveDeck(collection: Collection, name: string, edit: Edit) {
  const trimmed = name.trim();
  if (!trimmed) return 'Enter a deck name.';

  const existing = collection.decks.find((deck) => deck.id === edit.id);
  if (edit.mode === 'edit' && !existing) return 'This deck no longer exists.';
  if (edit.mode === 'create' && existing) return 'This deck ID is already in use.';

  const duplicate = collection.decks.some(
    (deck) => deck.id !== edit.id && normalizeDeckName(deck.name) === normalizeDeckName(trimmed),
  );
  if (duplicate) return 'A deck with this name already exists.';

  const deck = { id: edit.id, name: trimmed };
  const decks = existing
    ? collection.decks.map((item) => item.id === deck.id ? deck : item)
    : [...collection.decks, deck];
  return { ...collection, decks };
}

export function deleteDeck(collection: Collection, deckId: string): Collection {
  return {
    ...collection,
    decks: collection.decks.filter((deck) => deck.id !== deckId),
    cards: collection.cards.filter((card) => card.deckId !== deckId),
    ...(collection.clozeSources && { clozeSources: collection.clozeSources.filter((source) => source.deckId !== deckId) }),
    unfinishedSession: collection.unfinishedSession?.deckId === deckId
      ? null
      : collection.unfinishedSession,
  };
}

export function countDeckCards(cards: Flashcard[], deckId: string, now: number) {
  const deckCards = cards.filter((card) => card.deckId === deckId);
  return {
    total: deckCards.length,
    due: deckCards.filter((card) => isDue(card, now)).length,
  };
}

export function saveCard(
  collection: Collection,
  deckId: string,
  question: string,
  answer: string,
  edit: Edit,
  now: number,
) {
  if (!question.trim()) return 'Enter a question.';
  if (!answer.trim()) return 'Enter an answer.';
  if (!collection.decks.some((deck) => deck.id === deckId)) return 'This deck no longer exists.';

  const existing = collection.cards.find((card) => card.id === edit.id);
  if (edit.mode === 'edit' && existing?.deckId !== deckId) return 'This card no longer exists in this deck.';
  if (edit.mode === 'create' && existing) return 'This card ID is already in use.';

  const card: Flashcard = existing
    ? { ...existing, question, answer }
    : { id: edit.id, deckId, question, answer, box: 1, nextReviewAt: now };
  const cards = existing
    ? collection.cards.map((item) => item.id === card.id ? card : item)
    : [...collection.cards, card];
  return { ...collection, cards };
}

export function deleteCard(collection: Collection, deckId: string, cardId: string): Collection {
  const card = collection.cards.find((item) => item.id === cardId && item.deckId === deckId);
  if (!card) return collection;

  let session = collection.unfinishedSession;
  const queueIndex = session?.cardIds.indexOf(cardId) ?? -1;
  if (session && queueIndex !== -1) {
    const cardIds = session.cardIds.filter((id) => id !== cardId);
    const currentIndex = session.currentIndex - Number(queueIndex < session.currentIndex);
    session = currentIndex < cardIds.length
      ? {
          ...session,
          cardIds,
          currentIndex,
          isAnswerVisible: queueIndex !== session.currentIndex && session.isAnswerVisible,
        }
      : null;
  }
  return {
    ...collection,
    cards: collection.cards.filter((item) => item.id !== cardId),
    unfinishedSession: session,
  };
}
