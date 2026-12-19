// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { App } from './App';
import { serializeBackup } from './backup';
import { emptySnapshot } from './snapshot';
import { loadStorage, STORAGE_KEY } from './storage';

const existing = {
  ...emptySnapshot(),
  decks: [{ id: 'old', name: 'Old' }],
  cards: [{ id: 'old-card', deckId: 'old', question: 'Q', answer: 'A', box: 1, nextReviewAt: 10 }] as const,
  unfinishedSession: {
    deckId: 'old', cardIds: ['old-card'], currentIndex: 0, isAnswerVisible: false, isTimed: false,
    correctCount: 0, incorrectCount: 0, timeoutCount: 0, changedBoxCount: 0, startedAt: 10,
  },
  settings: { intervalUnit: 'minutes' },
};

function open() {
  const raw = JSON.stringify(existing);
  localStorage.setItem(STORAGE_KEY, raw);
  window.history.replaceState(null, '', '/#/settings');
  render(<App />);
  return raw;
}

function choose(read: () => Promise<string>) {
  const file = new File([], 'backup.json');
  Object.defineProperty(file, 'text', { value: read });
  fireEvent.change(screen.getByLabelText('انتخاب فایل پشتیبان JSON'), { target: { files: [file] } });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.removeItem(STORAGE_KEY);
  window.history.replaceState(null, '', '/');
});

test('cancellation and a failed save preserve the old snapshot, then a confirmed empty backup replaces it', async () => {
  const raw = open();
  const backup = serializeBackup({ decks: [], cards: [] });
  choose(() => Promise.resolve(backup));
  await screen.findByText(/0 دسته و 0 کارت وارد می‌شود/);
  expect(localStorage.getItem(STORAGE_KEY)).toBe(raw);
  fireEvent.click(screen.getByRole('button', { name: 'لغو ورود فایل' }));
  expect(screen.queryByRole('button', { name: 'تأیید جایگزینی' })).toBeNull();
  expect(localStorage.getItem(STORAGE_KEY)).toBe(raw);

  choose(() => Promise.resolve(backup));
  const confirm = await screen.findByRole('button', { name: 'تأیید جایگزینی' });
  const write = vi.spyOn(Storage.prototype, 'setItem');
  write.mockImplementationOnce(() => { throw new DOMException('Full', 'QuotaExceededError'); });
  fireEvent.click(confirm);
  expect(screen.getByRole('alert').textContent).toMatch(/ذخیره ممکن نبود/);
  expect(localStorage.getItem(STORAGE_KEY)).toBe(raw);
  expect(loadStorage()).toMatchObject({ snapshot: existing });
  fireEvent.click(confirm);
  expect(loadStorage()).toMatchObject({
    snapshot: { decks: [], cards: [], unfinishedSession: null, settings: { intervalUnit: 'minutes' } },
  });
  expect(screen.getByText('پشتیبان بازیابی شد.')).toBeTruthy();
});

test('invalid input and file read failures never offer replacement or write storage', async () => {
  const raw = open();
  const write = vi.spyOn(Storage.prototype, 'setItem');
  choose(() => Promise.resolve('{'));
  expect((await screen.findByRole('alert')).textContent).toMatch(/JSON معتبر نیست/);
  choose(() => Promise.reject(new Error('Read failed')));
  expect((await screen.findByRole('alert')).textContent).toMatch(/خواندن فایل ممکن نبود/);
  expect(screen.queryByRole('button', { name: 'تأیید جایگزینی' })).toBeNull();
  expect(write).not.toHaveBeenCalled();
  expect(localStorage.getItem(STORAGE_KEY)).toBe(raw);
});
