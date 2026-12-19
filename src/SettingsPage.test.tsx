// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { App } from './App';
import { emptySnapshot } from './snapshot';
import type { Snapshot } from './snapshot';
import { loadStorage, STORAGE_KEY } from './storage';

const existing: Snapshot = {
  ...emptySnapshot(),
  decks: [{ id: 'deck', name: 'History' }],
  cards: [{ id: 'card', deckId: 'deck', question: 'Q', answer: 'A', box: 3, nextReviewAt: 1_700_000_000_000 }],
};

function openSettings() {
  window.history.replaceState(null, '', '/#/settings');
  return render(<App />);
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.removeItem(STORAGE_KEY);
  window.history.replaceState(null, '', '/');
});

test('switches to minutes, restores the setting on remount and switches back without rescheduling cards', () => {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
  const { unmount } = openSettings();
  const control = screen.getByRole('combobox', { name: 'فاصلهٔ مرور' });
  expect(control).toHaveProperty('value', 'days');

  fireEvent.change(control, { target: { value: 'minutes' } });
  expect(loadStorage()).toMatchObject({
    kind: 'ready',
    snapshot: { ...existing, settings: { intervalUnit: 'minutes' } },
  });
  unmount();
  openSettings();
  const restored = screen.getByRole('combobox', { name: 'فاصلهٔ مرور' });
  expect(restored).toHaveProperty('value', 'minutes');
  fireEvent.change(restored, { target: { value: 'days' } });
  expect(loadStorage()).toMatchObject({ kind: 'ready', snapshot: existing });
});

test('keeps the previous selection and saved snapshot when a write fails', () => {
  const raw = JSON.stringify(existing);
  window.localStorage.setItem(STORAGE_KEY, raw);
  openSettings();
  const control = screen.getByRole('combobox', { name: 'فاصلهٔ مرور' });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
    throw new DOMException('Full', 'QuotaExceededError');
  });
  fireEvent.change(control, { target: { value: 'minutes' } });
  expect(control).toHaveProperty('value', 'days');
  expect(screen.getByRole('alert').textContent).toMatch(/ذخیره ممکن نبود/);
  expect(window.localStorage.getItem(STORAGE_KEY)).toBe(raw);
});
