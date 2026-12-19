import { isRecord, validateCollection } from './snapshot';
import type { Collection } from './collection';

export type BackupCollection = Pick<Collection, 'decks' | 'cards'>;

const backupFields = ['version', 'decks', 'cards'];
const deckFields = ['id', 'name'];
const cardFields = ['id', 'deckId', 'question', 'answer', 'box', 'nextReviewAt'];

export function parseBackup(text: string): BackupCollection | string {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return 'The file is not valid JSON.';
  }
  if (!isRecord(value) || value.version !== 1) return 'This backup format or version is unsupported.';
  const collection = validateCollection(value.decks, value.cards);
  if (typeof collection === 'string') return collection;
  const { decks, cards } = collection;
  if (Object.keys(value).some((key) => !backupFields.includes(key))
    || decks.some((deck) => Object.keys(deck).some((key) => !deckFields.includes(key)))
    || cards.some((card) => Object.keys(card).some((key) => !cardFields.includes(key)))) {
    return 'The file contains unsupported fields. This version supports backups of standard cards only.';
  }
  return { decks, cards };
}

export function serializeBackup({ decks, cards }: BackupCollection) {
  return JSON.stringify({ version: 1, decks, cards }, null, 2);
}
