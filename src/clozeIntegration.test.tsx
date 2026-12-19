// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { App } from './App';
import { parseBackup, serializeBackup } from './backup';
import { deleteClozeSource, saveClozeSource } from './clozeCollection';
import type { Collection } from './collection';
import { emptySnapshot } from './snapshot';
import { loadStorage, STORAGE_KEY } from './storage';
import { gradeStudy, revealAnswer, startStudy } from './study';

const initial = { ...emptySnapshot(), decks: [{ id: 'd', name: 'جغرافیا' }] };
const source = { id: 'source', deckId: 'd', text: 'The capital of [[Iran]] is [[Tehran]].', blankCardIds: ['a', 'b'] };

function valid<T>(value: T | string): T {
  if (typeof value === 'string') throw new Error(value);
  return value;
}

function active(collection: Collection) {
  if (!collection.unfinishedSession) throw new Error('Expected study session');
  return collection.unfinishedSession;
}

afterEach(() => {
  cleanup();
  localStorage.removeItem(STORAGE_KEY);
  window.history.replaceState(null, '', '/');
});

test.each([false, true])('grades and summarizes generated cards (timed = %s)', (timed) => {
  const generated = valid(saveClozeSource(initial, source, 100));
  const started = valid(startStudy(generated, 'd', 100, timed));
  const first = valid(revealAnswer(started, active(started)));
  const graded = valid(gradeStudy(first, active(first), true, 'minutes', 110, timed ? 200 : undefined));
  const second = timed ? graded.collection : valid(revealAnswer(graded.collection, active(graded.collection)));
  const final = valid(gradeStudy(second, active(second), false, 'minutes', 200, timed ? 200 : undefined));
  expect(final.completed).toMatchObject({ correctCount: 1, incorrectCount: 1, timeoutCount: Number(timed), changedBoxCount: 1 });
  expect(final.collection.cards).toMatchObject([{ id: 'a', box: 2, nextReviewAt: 120110 }, { id: 'b', box: 1 }]);
  expect(parseBackup(serializeBackup(final.collection))).toEqual({
    decks: initial.decks, cards: final.collection.cards, clozeSources: [source],
  });
  const malformed = { ...source, blankCardIds: ['a', 'a'] };
  expect(typeof parseBackup(serializeBackup({ ...final.collection, clozeSources: [malformed] }))).toBe('string');
  const deleted = deleteClozeSource(started, source);
  expect(deleted).toMatchObject({ cards: [], clozeSources: [], unfinishedSession: null });
});

test('creates in the deck view, restores on reload and edits prose without losing schedules', () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
  window.history.replaceState(null, '', '/#/cards?deck=d');
  const mount = render(<App />);
  fireEvent.change(screen.getByLabelText('متن جای خالی'), { target: { value: source.text } });
  fireEvent.click(screen.getByRole('button', { name: 'ساخت کارت‌های جای خالی' }));
  expect(screen.getByRole('heading', { name: 'The capital of […] is Tehran.' })).toBeTruthy();
  const loaded = loadStorage();
  if (loaded.kind !== 'ready') throw new Error('Expected saved collection');
  mount.unmount();
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'ویرایش متن جای خالی' }));
  const prefix = screen.getAllByLabelText('متن پیرامون')[0];
  if (!prefix) throw new Error('Expected editable prefix');
  fireEvent.change(prefix, { target: { value: 'Capital of ' } });
  fireEvent.click(screen.getByRole('button', { name: 'ذخیرهٔ متن جای خالی' }));
  expect(screen.getByRole('heading', { name: 'Capital of […] is Tehran.' })).toBeTruthy();
  const edited = loadStorage();
  if (edited.kind !== 'ready') throw new Error('Expected saved edit');
  expect(edited.snapshot.cards.map(({ id, box, nextReviewAt }) => ({ id, box, nextReviewAt })))
    .toEqual(loaded.snapshot.cards.map(({ id, box, nextReviewAt }) => ({ id, box, nextReviewAt })));
});
