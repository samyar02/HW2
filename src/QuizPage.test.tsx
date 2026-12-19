// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { App } from './App';
import { saveClozeSource } from './clozeCollection';
import { emptySnapshot } from './snapshot';
import { loadStorage, STORAGE_KEY } from './storage';

function seed(timed: boolean) {
  const initial = {
    ...emptySnapshot(),
    decks: [{ id: 'd', name: 'جغرافیا' }, { id: 'empty', name: 'خالی' }],
    cards: [{ id: 'basic', deckId: 'd', question: 'Largest city?', answer: ' New York ', box: 4, nextReviewAt: 12345 }] as const,
  };
  const source = { id: 'source', deckId: 'd', text: 'Capital of [[Iran]]?', blankCardIds: ['cloze'] };
  const generated = saveClozeSource({ ...initial, cards: [...initial.cards] }, source, 1000);
  if (typeof generated === 'string') throw new Error(generated);
  const snapshot = {
    ...initial, ...generated,
    unfinishedSession: {
      deckId: 'd', cardIds: ['basic', 'cloze'], currentIndex: 1, isTimed: timed,
      isAnswerVisible: false, correctCount: 1, incorrectCount: 0, changedBoxCount: 1, timeoutCount: 0, startedAt: 1000,
    },
    lastStudyResult: {
      deckId: 'd', endedEarly: false, isTimed: false, total: 1,
      correctCount: 1, incorrectCount: 0, changedBoxCount: 1, timeoutCount: 0, durationMs: 2000,
    },
  };
  const raw = JSON.stringify(snapshot);
  localStorage.setItem(STORAGE_KEY, raw);
  return raw;
}

function go(route: string) {
  act(() => {
    window.history.replaceState(null, '', route);
    window.dispatchEvent(new Event('hashchange'));
  });
}

function start() {
  fireEvent.change(screen.getByLabelText('دستهٔ تمرین'), { target: { value: 'd' } });
  fireEvent.click(screen.getByRole('button', { name: 'شروع تمرین' }));
}

function submit(text: string) {
  fireEvent.change(screen.getByLabelText('پاسخ شما'), { target: { value: text } });
  const button = screen.getByRole('button', { name: 'ثبت پاسخ' });
  fireEvent.click(button);
  fireEvent.click(button);
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.removeItem(STORAGE_KEY);
  window.history.replaceState(null, '', '/');
});

test('completes normal and cloze questions, lists only mistakes, and preserves the entire snapshot', () => {
  const raw = seed(false);
  const before = loadStorage();
  const write = vi.spyOn(Storage.prototype, 'setItem');
  go('/#/quiz');
  render(<App />);
  fireEvent.change(screen.getByLabelText('دستهٔ تمرین'), { target: { value: 'empty' } });
  expect(screen.getByText('این دسته کارتی برای تمرین ندارد.')).toBeTruthy();
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'شروع تمرین' }).disabled).toBe(true);
  start();
  expect(screen.getByRole('heading', { name: 'Largest city?' })).toBeTruthy();
  expect(screen.queryByText('New York')).toBeNull();
  submit('  new York ');
  expect(screen.getByRole('heading', { name: 'پاسخ نادرست بود' })).toBeTruthy();
  expect(screen.getByText('New York')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'کارت بعدی' }));
  expect(screen.getByRole('heading', { name: 'Capital of […]?' })).toBeTruthy();
  expect(screen.queryByText('Iran')).toBeNull();
  submit('  Iran  ');
  expect(screen.getByRole('heading', { name: 'پاسخ درست بود' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'دیدن نتیجه' }));

  const mistakes = within(screen.getByRole('list', { name: 'پاسخ‌های نادرست' }));
  expect(mistakes.getAllByRole('listitem')).toHaveLength(1);
  expect(mistakes.getByText('Largest city?')).toBeTruthy();
  expect(mistakes.getByText('new York').textContent).toBe('  new York ');
  expect(mistakes.getByText('New York').textContent).toBe(' New York ');
  expect(screen.getByText('1 درست · 1 نادرست')).toBeTruthy();
  expect(write).not.toHaveBeenCalled();
  expect(localStorage.getItem(STORAGE_KEY)).toBe(raw);
  expect(loadStorage()).toEqual(before);
});

test('an active timed study cannot write during practice and retains its original deadline', () => {
  vi.useFakeTimers({ now: 3000 });
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  const raw = seed(true);
  go('/#/study');
  render(<App />);
  expect(screen.getByRole('timer').textContent).toContain('15');
  go('/#/quiz');
  start();
  act(() => { vi.advanceTimersByTime(20_000); });
  expect(localStorage.getItem(STORAGE_KEY)).toBe(raw);
  go('/#/study');
  act(() => { vi.advanceTimersByTime(0); });
  expect(loadStorage()).toMatchObject({
    snapshot: { unfinishedSession: null, lastStudyResult: { incorrectCount: 1, timeoutCount: 1 } },
  });
});
