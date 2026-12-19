import { expect, test } from 'vitest';
import { parseBackup, serializeBackup } from './backup';
import type { BackupCollection } from './backup';

const deck = { id: 'deck', name: 'فارسی' };
const card = { id: 'card', deckId: 'deck', question: 'پرسش', answer: 'Answer\nsecond line', box: 5, nextReviewAt: 12345 } as const;
const collection: BackupCollection = { decks: [deck], cards: [card] };

test.each([collection, { decks: [], cards: [] }])('round-trips the entire collection without losing fields', (value) => {
  expect(parseBackup(serializeBackup(value))).toEqual(value);
});

test.each([
  ['broken JSON', '{'],
  ['wrong shape', '[]'],
  ['wrong version', JSON.stringify({ ...collection, version: 2 })],
  ['missing cards', JSON.stringify({ version: 1, decks: [deck] })],
  ['missing answer', JSON.stringify({ version: 1, ...collection, cards: [{ ...card, answer: undefined }] })],
  ['missing box', JSON.stringify({ version: 1, ...collection, cards: [{ ...card, box: undefined }] })],
  ['invalid box', JSON.stringify({ version: 1, ...collection, cards: [{ ...card, box: 6 }] })],
  ['invalid time', JSON.stringify({ version: 1, ...collection, cards: [{ ...card, nextReviewAt: -1 }] })],
  ['duplicate deck IDs', JSON.stringify({ version: 1, ...collection, decks: [deck, { ...deck, name: 'Other' }] })],
  ['duplicate card IDs', JSON.stringify({ version: 1, ...collection, cards: [card, card] })],
  ['orphan reference', JSON.stringify({ version: 1, ...collection, decks: [] })],
  ['unsupported cloze fields', JSON.stringify({ version: 1, ...collection, cards: [{ ...card, cloze: { sourceId: 'missing' } }] })],
])('rejects %s', (_description, raw) => {
  expect(typeof parseBackup(raw)).toBe('string');
});
