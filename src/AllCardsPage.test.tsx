// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { App } from './App';
import { emptySnapshot } from './snapshot';
import type { Snapshot } from './snapshot';
import { STORAGE_KEY } from './storage';

const now = 1_700_000_000_000;
const snapshot: Snapshot = {
  ...emptySnapshot(),
  decks: [{ id: 'metals', name: 'Chemistry' }, { id: 'language', name: 'فارسی' }],
  cards: [
    { id: 'due', deckId: 'metals', question: 'CoPPer', answer: 'Metal', nextReviewAt: now, box: 1 },
    { id: 'future', deckId: 'metals', question: 'Conductive element', answer: 'COPPER', nextReviewAt: now + 1000, box: 2 },
    { id: 'persian', deckId: 'language', question: 'نام فلز چیست؟', answer: 'مس یک فلز است', nextReviewAt: now - 1, box: 4 },
  ],
};

function openAllCards() {
  vi.useFakeTimers({ now });
  window.history.replaceState(null, '', '/#/all-cards');
  render(<App />);
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.localStorage.removeItem(STORAGE_KEY);
  window.history.replaceState(null, '', '/');
});

test('filters live by both controls, then restores every original card without writing storage', () => {
  const raw = JSON.stringify(snapshot);
  window.localStorage.setItem(STORAGE_KEY, raw);
  const write = vi.spyOn(Storage.prototype, 'setItem');
  openAllCards();
  const list = within(screen.getByRole('list', { name: 'کارت‌ها' }));
  const original = list.getAllByRole('heading').map((heading) => heading.textContent);
  expect(original).toEqual(['CoPPer', 'Conductive element', 'نام فلز چیست؟']);
  expect(list.getAllByRole('link', { name: 'Chemistry' })[0]?.getAttribute('href')).toBe('#/cards?deck=metals');
  expect(list.getByText('جعبهٔ 1 · آمادهٔ مرور')).toBeTruthy();
  expect(list.getByText('جعبهٔ 2 · موعد نرسیده')).toBeTruthy();

  const search = screen.getByRole('searchbox');
  const status = screen.getByLabelText('وضعیت مرور');
  fireEvent.change(search, { target: { value: 'cOpPeR' } });
  expect(list.getAllByRole('heading').map((heading) => heading.textContent)).toEqual(['CoPPer', 'Conductive element']);
  fireEvent.change(status, { target: { value: 'not-due' } });
  expect(list.getAllByRole('heading').map((heading) => heading.textContent)).toEqual(['Conductive element']);
  fireEvent.change(search, { target: { value: 'يك فلز' } });
  expect(screen.getByRole('status').textContent).toMatch(/کارتی پیدا نشد/);
  fireEvent.change(status, { target: { value: 'due' } });
  expect(screen.getByRole('heading', { name: 'نام فلز چیست؟' })).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'پاک کردن جست‌وجو و فیلترها' }));
  expect(search).toHaveProperty('value', '');
  expect(status).toHaveProperty('value', 'all');
  const restored = within(screen.getByRole('list', { name: 'کارت‌ها' }));
  expect(restored.getAllByRole('heading').map((heading) => heading.textContent)).toEqual(original);
  expect(screen.getByRole('status').textContent).toBe('نمایش 3 از 3 کارت');
  expect(write).not.toHaveBeenCalled();
  expect(window.localStorage.getItem(STORAGE_KEY)).toBe(raw);
});

test('refreshes the Due filter at the exact next review time', () => {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  openAllCards();
  fireEvent.change(screen.getByLabelText('وضعیت مرور'), { target: { value: 'due' } });
  expect(screen.queryByRole('heading', { name: 'Conductive element' })).toBeNull();
  act(() => { vi.advanceTimersByTime(999); });
  expect(screen.queryByRole('heading', { name: 'Conductive element' })).toBeNull();
  act(() => { vi.advanceTimersByTime(1); });
  expect(screen.getByRole('heading', { name: 'Conductive element' })).toBeTruthy();
});

test('dashboard and All Cards agree when the clock crosses a due boundary', () => {
  const raw = JSON.stringify({
    ...snapshot,
    decks: [{ id: 'metals', name: 'Chemistry' }],
    cards: [snapshot.cards.find(({ id }) => id === 'future')],
  });
  window.localStorage.setItem(STORAGE_KEY, raw);
  vi.useFakeTimers({ now });
  window.history.replaceState(null, '', '/#/decks');
  render(<App />);
  expect(screen.getByText('1 کارت · 0 آمادهٔ مرور')).toBeTruthy();
  act(() => { vi.advanceTimersByTime(999); });
  expect(screen.getByText('1 کارت · 0 آمادهٔ مرور')).toBeTruthy();
  act(() => { vi.advanceTimersByTime(1); });
  expect(screen.getByText('1 کارت · 1 آمادهٔ مرور')).toBeTruthy();
  act(() => {
    window.history.replaceState(null, '', '/#/all-cards');
    window.dispatchEvent(new Event('hashchange'));
  });
  expect(screen.getByText('جعبهٔ 2 · آمادهٔ مرور')).toBeTruthy();
  expect(window.localStorage.getItem(STORAGE_KEY)).toBe(raw);
});

test('points an empty collection to Decks', () => {
  openAllCards();
  expect(screen.getByText(/هنوز کارتی ندارید/)).toBeTruthy();
  expect(screen.queryByRole('searchbox')).toBeNull();
  expect(screen.getByRole('main').querySelector('a')?.getAttribute('href')).toBe('#/decks');
});
