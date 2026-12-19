import type { ClozeSource, Deck, Flashcard, StudySession } from '../types';
import { reconcileCloze } from './cloze';
import { normalizeDeckName } from './collection';
import type { Collection } from './collection';
import type { IntervalUnit } from './scheduling';
import type { StudyResult } from './studyResults';

export type Snapshot = Collection & {
  version: 1;
  settings: { intervalUnit: IntervalUnit };
  lastStudyResult: StudyResult | null;
};

export function emptySnapshot(): Snapshot {
  return {
    version: 1,
    decks: [],
    cards: [],
    unfinishedSession: null,
    lastStudyResult: null,
    settings: { intervalUnit: 'days' },
  };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isList(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isId(value: unknown): value is string {
  return isText(value) && value === value.trim();
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isTimestamp(value: unknown): value is number {
  return isCount(value) && value <= 8_640_000_000_000_000;
}

function isDeck(value: unknown): value is Deck {
  return isRecord(value) && Object.keys(value).length === 2 && isId(value.id) && isText(value.name);
}

function isCard(value: unknown): value is Flashcard {
  if (!isRecord(value) || Object.keys(value).length !== 6) return false;
  const { box } = value;
  return isId(value.id) && isId(value.deckId) && isText(value.question) && isText(value.answer)
    && (box === 1 || box === 2 || box === 3 || box === 4 || box === 5)
    && isTimestamp(value.nextReviewAt);
}

function isSession(value: unknown, decks: Set<string>, cards: Map<string, Flashcard>): value is StudySession {
  if (!isRecord(value)) return false;
  const {
    deckId, cardIds, currentIndex, isAnswerVisible, isTimed, startedAt,
    correctCount, incorrectCount, timeoutCount, changedBoxCount,
  } = value;
  if (
    !isId(deckId) || !decks.has(deckId) || !isList(cardIds) || !cardIds.every(isId)
    || !isCount(currentIndex) || currentIndex >= cardIds.length
    || typeof isAnswerVisible !== 'boolean' || typeof isTimed !== 'boolean' || !isTimestamp(startedAt)
    || !isCount(correctCount) || !isCount(incorrectCount) || !isCount(timeoutCount) || !isCount(changedBoxCount)
  ) return false;

  const answered = correctCount + incorrectCount;
  // Deleting an answered card shortens the queue but keeps the historical tally.
  const total = answered + (cardIds.length - currentIndex);
  return Number.isSafeInteger(total) && answered >= currentIndex
    && changedBoxCount <= answered && timeoutCount <= incorrectCount
    && (isTimed || timeoutCount === 0)
    && new Set(cardIds).size === cardIds.length
    && cardIds.every((id) => cards.get(id)?.deckId === deckId);
}

function isStudyResult(value: unknown): value is StudyResult {
  if (!isRecord(value)) return false;
  const {
    deckId, endedEarly, isTimed, total, correctCount, incorrectCount,
    changedBoxCount, timeoutCount, durationMs,
  } = value;
  if (
    !isId(deckId) || typeof endedEarly !== 'boolean' || typeof isTimed !== 'boolean'
    || !isCount(total) || !isCount(correctCount) || !isCount(incorrectCount)
    || !isCount(changedBoxCount) || !isCount(timeoutCount) || !isCount(durationMs)
  ) return false;
  const answered = correctCount + incorrectCount;
  return Number.isSafeInteger(answered) && answered <= total && (endedEarly || answered === total)
    && changedBoxCount <= answered && timeoutCount <= incorrectCount && (isTimed || timeoutCount === 0);
}

function isClozeSource(value: unknown): value is ClozeSource {
  return isRecord(value) && isId(value.id) && isId(value.deckId) && isText(value.text)
    && isList(value.blankCardIds) && value.blankCardIds.every(isId)
    && Object.keys(value).length === 4;
}

export function validateCollection(decks: unknown, cards: unknown, clozeSources?: unknown) {
  if (!isList(decks) || !decks.every(isDeck)) return 'Saved decks have missing or invalid fields.';
  if (!isList(cards) || !cards.every(isCard)) return 'Saved cards have missing or invalid fields.';

  const deckIds = new Set(decks.map((deck) => deck.id));
  const cardsById = new Map(cards.map((card) => [card.id, card]));
  if (deckIds.size !== decks.length || cardsById.size !== cards.length) return 'Saved IDs are duplicated.';
  if (new Set(decks.map((deck) => normalizeDeckName(deck.name))).size !== decks.length) {
    return 'Saved deck names are duplicated.';
  }
  if (cards.some((card) => !deckIds.has(card.deckId))) return 'A saved card refers to a missing deck.';
  if (clozeSources !== undefined && (!isList(clozeSources) || !clozeSources.every(isClozeSource))) {
    return 'اطلاعات متن جای خالی نامعتبر است.';
  }
  const sources = clozeSources ?? [];
  const sourceIds = new Set<string>();
  const claimed = new Set<string>();
  for (const source of sources) {
    if (sourceIds.has(source.id) || !deckIds.has(source.deckId)) return 'شناسه یا دستهٔ متن جای خالی نامعتبر است.';
    sourceIds.add(source.id);
    const linked: Flashcard[] = [];
    for (const id of source.blankCardIds) {
      const card = cardsById.get(id);
      if (!card || card.deckId !== source.deckId || claimed.has(id)) return 'پیوند کارت جای خالی نامعتبر است.';
      claimed.add(id);
      linked.push(card);
    }
    const regenerated = reconcileCloze(source.text, source.blankCardIds, linked, source.deckId, 0);
    if (typeof regenerated === 'string' || regenerated.cards.some((card, index) => card.question !== linked[index]?.question)) {
      return 'متن جای خالی با کارت‌های آن سازگار نیست.';
    }
  }
  return { decks, cards, deckIds, cardsById, ...(clozeSources !== undefined && { clozeSources: sources }) };
}

export function validateSnapshot(input: unknown) {
  if (!isRecord(input) || input.version !== 1) return 'The saved data format is unsupported.';
  const { settings, unfinishedSession, lastStudyResult } = input;
  const collection = validateCollection(input.decks, input.cards, input.clozeSources);
  if (typeof collection === 'string') return collection;
  const { decks, cards, deckIds, cardsById, clozeSources } = collection;

  const issues: string[] = [];
  let validSettings = emptySnapshot().settings;
  if (isRecord(settings) && (settings.intervalUnit === 'days' || settings.intervalUnit === 'minutes')) {
    validSettings = { intervalUnit: settings.intervalUnit };
  } else {
    issues.push('Saved settings are invalid. The default is days.');
  }

  let validSession: Snapshot['unfinishedSession'] = null;
  if (isSession(unfinishedSession, deckIds, cardsById)) {
    validSession = unfinishedSession;
  } else if (unfinishedSession !== null) {
    issues.push('The unfinished study session is invalid.');
  }

  let validResult: StudyResult | null = null;
  if (isStudyResult(lastStudyResult)) {
    validResult = lastStudyResult;
  } else if (lastStudyResult !== undefined && lastStudyResult !== null) {
    issues.push('The saved study result is invalid.');
  }

  const snapshot: Snapshot = {
    version: 1, decks, cards, settings: validSettings, unfinishedSession: validSession,
    lastStudyResult: validResult,
    ...(clozeSources && { clozeSources }),
  };
  return { snapshot, issues };
}
