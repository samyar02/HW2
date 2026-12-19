import { expect, test, vi } from 'vitest';
import { parseBackup, serializeBackup } from './backup';
import { emptySnapshot } from './snapshot';
import type { Snapshot } from './snapshot';
import { loadStorage, saveStorage, STORAGE_KEY } from './storage';

const deck = { id: 'a', name: 'Algebra' };
const card = { id: 'a1', deckId: 'a', question: 'Q', answer: 'A', box: 4, nextReviewAt: 200 } as const;
const session = {
  deckId: 'a', cardIds: ['a1'], currentIndex: 0, isAnswerVisible: true, isTimed: true,
  correctCount: 0, incorrectCount: 0, timeoutCount: 0, changedBoxCount: 0, startedAt: 100,
};
const fixture: Snapshot = {
  ...emptySnapshot(), decks: [deck], cards: [card], unfinishedSession: session,
  settings: { intervalUnit: 'minutes' },
};

function memoryStorage(initial: string | null) {
  let raw = initial;
  const store = {
    getItem: vi.fn(() => raw),
    setItem: vi.fn((_key: string, value: string) => { raw = value; }),
  };
  return { store, open: () => store, raw: () => raw };
}

test('rejects a session whose answered and pending counts would exceed safe integer precision', () => {
  const raw = JSON.stringify({
    ...fixture, unfinishedSession: { ...session, correctCount: Number.MAX_SAFE_INTEGER },
  });
  const memory = memoryStorage(raw);
  expect(loadStorage(memory.open)).toMatchObject({
    kind: 'recovery', hasCollection: true, snapshot: { unfinishedSession: null },
  });
  expect(memory.raw()).toBe(raw);
  expect(memory.store.setItem).not.toHaveBeenCalled();
});

test.each([
  { ...fixture, cards: [{ ...card, tag: 'extra' }] },
  { ...fixture, decks: [{ ...deck, notes: 'extra' }] },
])('rejects unsupported record fields consistently in storage and backups', (snapshot) => {
  const raw = JSON.stringify(snapshot);
  const memory = memoryStorage(raw);
  expect(loadStorage(memory.open)).toMatchObject({ kind: 'recovery', raw });
  expect(typeof parseBackup(serializeBackup(snapshot))).toBe('string');
  expect(memory.raw()).toBe(raw);
});

test('opens a missing key without creating it and accepts a valid empty collection', () => {
  const missing = memoryStorage(null);
  expect(loadStorage(missing.open)).toEqual({ kind: 'ready', snapshot: emptySnapshot(), raw: null });
  expect(missing.store.setItem).not.toHaveBeenCalled();
  const empty = memoryStorage(JSON.stringify(emptySnapshot()));
  expect(loadStorage(empty.open)).toMatchObject({ kind: 'ready', snapshot: emptySnapshot() });
  expect(empty.store.setItem).not.toHaveBeenCalled();
});

test('round-trips decks, cards, review progress, settings and unfinished study', () => {
  const memory = memoryStorage(null);
  const saved = saveStorage(fixture, null, memory.open);
  expect(saved).toMatchObject({ kind: 'ready', snapshot: fixture });
  expect(loadStorage(memory.open)).toEqual(saved);
  expect(memory.store.setItem).toHaveBeenCalledOnce();
  expect(memory.store.setItem).toHaveBeenCalledWith(STORAGE_KEY, memory.raw());
});

test('reads older snapshots and keeps the original value when a saved study result is inconsistent', () => {
  const legacyRaw = JSON.stringify({ ...fixture, lastStudyResult: undefined });
  expect(loadStorage(memoryStorage(legacyRaw).open)).toMatchObject({
    kind: 'ready', snapshot: { ...fixture, lastStudyResult: null },
  });
  const raw = JSON.stringify({
    ...fixture,
    lastStudyResult: {
      deckId: deck.id, endedEarly: true, isTimed: true, total: 1,
      correctCount: 0, incorrectCount: 1, timeoutCount: 2, changedBoxCount: 0, durationMs: 15_000,
    },
  });
  const memory = memoryStorage(raw);
  expect(loadStorage(memory.open)).toMatchObject({
    kind: 'recovery', hasCollection: true, raw, snapshot: { ...fixture, lastStudyResult: null },
  });
  expect(memory.store.setItem).not.toHaveBeenCalled();
});

test.each([
  ['empty value', ''],
  ['whitespace value', ' \n'],
  ['malformed JSON', '{"version":'],
  ['null at the root', 'null'],
  ['array at the root', '[]'],
  ['unsupported version', JSON.stringify({ ...fixture, version: 2 })],
  ['wrong cards shape', JSON.stringify({ ...fixture, cards: {} })],
  ['invalid deck name', JSON.stringify({ ...fixture, decks: [{ ...deck, name: ' ' }] })],
  ['normalized duplicate deck names', JSON.stringify({ ...fixture, decks: [deck, { id: 'b', name: ' ALGEBRA ' }] })],
  ['duplicate deck IDs', JSON.stringify({ ...fixture, decks: [deck, { ...deck, name: 'Biology' }] })],
  ['duplicate card IDs', JSON.stringify({ ...fixture, cards: [card, card] })],
  ['missing box', JSON.stringify({ ...fixture, cards: [{ ...card, box: undefined }] })],
  ['missing question', JSON.stringify({ ...fixture, cards: [{ ...card, question: undefined }] })],
  ['missing deck reference', JSON.stringify({ ...fixture, cards: [{ ...card, deckId: undefined }] })],
  ['blank answer', JSON.stringify({ ...fixture, cards: [{ ...card, answer: ' ' }] })],
  ['invalid ID', JSON.stringify({ ...fixture, cards: [{ ...card, id: ' ' }] })],
  ['orphan card', JSON.stringify({ ...fixture, cards: [{ ...card, deckId: 'missing' }] })],
])('preserves the original value after %s', (_description, raw) => {
  const memory = memoryStorage(raw);
  expect(loadStorage(memory.open)).toMatchObject({ kind: 'recovery', hasCollection: false, raw });
  expect(memory.store.setItem).not.toHaveBeenCalled();
  expect(memory.raw()).toBe(raw);
});

test.each([0, 6, 1.5, '1'])('rejects invalid box %j', (box) => {
  const raw = JSON.stringify({ ...fixture, cards: [{ ...card, box }] });
  const memory = memoryStorage(raw);
  expect(loadStorage(memory.open)).toMatchObject({ kind: 'recovery', hasCollection: false, raw });
});

test.each([-1, 1.5, 8_641_000_000_000_000, 'not-a-date', null])('rejects invalid review time %j', (nextReviewAt) => {
  const raw = JSON.stringify({ ...fixture, cards: [{ ...card, nextReviewAt }] });
  const memory = memoryStorage(raw);
  expect(loadStorage(memory.open)).toMatchObject({ kind: 'recovery', hasCollection: false, raw });
});

test.each([
  ['invalid cursor', { ...session, currentIndex: 1 }],
  ['missing queue card', { ...session, cardIds: ['missing'] }],
  ['duplicate queue card', { ...session, cardIds: ['a1', 'a1'] }],
  ['cross-deck queue card', { ...session, deckId: 'b' }],
  ['normal timeout', { ...session, isTimed: false, timeoutCount: 1, incorrectCount: 1 }],
  ['impossible counts', { ...session, changedBoxCount: 1, timeoutCount: 1 }],
  ['invalid start', { ...session, startedAt: -1 }],
])('preserves the collection with an %s', (_description, unfinishedSession) => {
  const decks = [deck, { id: 'b', name: 'Biology' }];
  const raw = JSON.stringify({ ...fixture, decks, unfinishedSession });
  const memory = memoryStorage(raw);
  expect(loadStorage(memory.open)).toMatchObject({
    kind: 'recovery', hasCollection: true, raw,
    snapshot: { ...fixture, decks, unfinishedSession: null },
  });
  expect(memory.store.setItem).not.toHaveBeenCalled();
});

test('offers default settings without replacing the original and saves only when repair is requested', () => {
  const raw = JSON.stringify({ ...fixture, settings: { intervalUnit: 'seconds' } });
  const memory = memoryStorage(raw);
  const loaded = loadStorage(memory.open);
  expect(loaded).toMatchObject({
    kind: 'recovery', hasCollection: true, raw,
    snapshot: { ...fixture, settings: { intervalUnit: 'days' } },
  });
  expect(memory.raw()).toBe(raw);
  if (loaded.kind !== 'recovery') throw new Error('Expected recovery.');
  expect(saveStorage(loaded.snapshot, loaded.raw, memory.open)).toMatchObject({ kind: 'ready' });
  expect(loadStorage(memory.open)).toMatchObject({ kind: 'ready', snapshot: loaded.snapshot });
});

test('handles denied access to storage and a failed getItem', () => {
  expect(loadStorage(() => { throw new DOMException('Denied', 'SecurityError'); })).toMatchObject({ kind: 'unavailable' });
  const memory = memoryStorage(null);
  memory.store.getItem.mockImplementation(() => { throw new DOMException('Denied', 'SecurityError'); });
  expect(loadStorage(memory.open)).toMatchObject({ kind: 'unavailable' });
  expect(saveStorage(fixture, null, memory.open)).toMatch(/could not be saved/);
  expect(memory.store.setItem).not.toHaveBeenCalled();
});

test('reports quota failure, keeps the previous value, and accepts a later retry', () => {
  const old = JSON.stringify(emptySnapshot());
  const memory = memoryStorage(old);
  memory.store.setItem.mockImplementationOnce(() => { throw new DOMException('Full', 'QuotaExceededError'); });
  expect(saveStorage(fixture, old, memory.open)).toMatch(/could not be saved/);
  expect(memory.raw()).toBe(old);
  expect(saveStorage(fixture, old, memory.open)).toMatchObject({ kind: 'ready', snapshot: fixture });
});

test('rejects stale and invalid writes before calling setItem', () => {
  const newer = JSON.stringify(fixture);
  const memory = memoryStorage(newer);
  expect(saveStorage(emptySnapshot(), null, memory.open)).toMatch(/changed since/);
  expect(saveStorage({ ...fixture, cards: [{ ...card, deckId: 'missing' }] }, newer, memory.open)).toMatch(/invalid/);
  expect(memory.raw()).toBe(newer);
  expect(memory.store.setItem).not.toHaveBeenCalled();
});
