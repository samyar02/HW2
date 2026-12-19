// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { App } from './App';
import { emptySnapshot } from './snapshot';
import { loadStorage, STORAGE_KEY } from './storage';

const start = 1_700_000_000_000;

function open() {
  window.history.replaceState(null, '', '/#/study');
  return render(<StrictMode><App /></StrictMode>);
}

function seed() {
  vi.useFakeTimers({ now: start });
  let visibility: DocumentVisibilityState = 'visible';
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    ...emptySnapshot(),
    settings: { intervalUnit: 'minutes' },
    decks: [{ id: 'deck', name: 'Deck' }],
    cards: ['First', 'Second', 'Third'].map((question, index) => ({
      id: question,
      deckId: 'deck',
      question,
      answer: `${question} answer`,
      box: 1,
      nextReviewAt: start - 3 + index,
    })),
  }));
  return (value: DocumentVisibilityState) => {
    visibility = value;
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
  };
}

function begin() {
  fireEvent.change(screen.getByLabelText('دستهٔ مطالعه'), { target: { value: 'deck' } });
  fireEvent.click(screen.getByRole('checkbox', { name: /مطالعهٔ زمان‌دار/ }));
  fireEvent.click(screen.getByRole('button', { name: 'شروع مطالعه' }));
}

function tick(ms: number) {
  act(() => { vi.advanceTimersByTime(ms); });
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.removeItem(STORAGE_KEY);
  window.history.replaceState(null, '', '/');
});

test('starts at 15 seconds, reveals without resetting, and warns in the final five seconds', () => {
  seed();
  open();
  begin();
  expect(screen.getByRole('timer').textContent).toBe('15 ثانیه باقی‌مانده');
  tick(5_000);
  fireEvent.click(screen.getByRole('button', { name: 'نمایش پاسخ' }));
  expect(screen.getByText('First answer')).toBeTruthy();
  expect(screen.getByRole('timer').textContent).toBe('10 ثانیه باقی‌مانده');
  tick(4_999);
  expect(screen.getByRole('timer').textContent).toBe('6 ثانیه باقی‌مانده');
  tick(1);
  expect(screen.getByRole('timer').textContent).toBe('5 ثانیه باقی‌مانده · زمان رو به پایان است');
  expect(screen.getByRole('timer').classList.contains('study-timer-warning')).toBe(true);
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'واگرد پاسخ' }).disabled).toBe(true);
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'انجام دوباره' }).disabled).toBe(true);
  tick(5_000);
  expect(screen.getByRole('heading', { name: 'Second' })).toBeTruthy();
  expect(screen.getByRole('timer').textContent).toBe('15 ثانیه باقی‌مانده');
  expect(loadStorage()).toMatchObject({
    snapshot: { unfinishedSession: { currentIndex: 1, correctCount: 0, incorrectCount: 1, timeoutCount: 1 } },
  });
});

test('expires before reveal, includes the timeout in incorrect results only once, and restores the summary', () => {
  seed();
  const mount = open();
  begin();
  tick(15_000);
  expect(screen.queryByText('First answer')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'پایان مطالعه' }));
  expect(screen.getByText('0 درست · 1 نادرست')).toBeTruthy();
  expect(screen.getByText('پایان زمان').nextElementSibling?.textContent).toBe('1');
  expect(screen.getByText('مدت مطالعه').nextElementSibling?.textContent).toBe('15 ثانیه');
  mount.unmount();
  open();
  expect(screen.getByText('0 درست · 1 نادرست')).toBeTruthy();
  expect(screen.getByText('پایان زمان').nextElementSibling?.textContent).toBe('1');
  expect(loadStorage()).toMatchObject({ snapshot: { unfinishedSession: null } });
});

test('a click at the exact deadline loses to expiry and a late callback cannot grade the next card', () => {
  seed();
  open();
  begin();
  fireEvent.click(screen.getByRole('button', { name: 'نمایش پاسخ' }));
  const button = screen.getByRole('button', { name: 'بلد بودم' });
  vi.setSystemTime(start + 15_000);
  fireEvent.click(button);
  fireEvent.click(button);
  tick(1000);
  expect(screen.getByRole('heading', { name: 'Second' })).toBeTruthy();
  expect(loadStorage()).toMatchObject({
    snapshot: { unfinishedSession: { currentIndex: 1, correctCount: 0, incorrectCount: 1, timeoutCount: 1 } },
  });
});

test('ending at expiry records only the expired card and clears the session in one write', () => {
  seed();
  open();
  begin();
  const before = localStorage.getItem(STORAGE_KEY);
  const write = vi.spyOn(Storage.prototype, 'setItem');
  write.mockImplementationOnce(() => { throw new DOMException('Full', 'QuotaExceededError'); });
  vi.setSystemTime(start + 15_000);
  fireEvent.click(screen.getByRole('button', { name: 'پایان مطالعه' }));
  expect(localStorage.getItem(STORAGE_KEY)).toBe(before);
  expect(screen.getByRole('heading', { name: 'First' })).toBeTruthy();

  write.mockClear();
  fireEvent.click(screen.getByRole('button', { name: 'تلاش دوباره برای ثبت پاسخ' }));
  expect(write).toHaveBeenCalledOnce();
  expect(loadStorage()).toMatchObject({
    kind: 'ready',
    snapshot: {
      cards: [
        { id: 'First', box: 1, nextReviewAt: start + 75_000 },
        { id: 'Second', box: 1, nextReviewAt: start - 2 },
        { id: 'Third', box: 1, nextReviewAt: start - 1 },
      ],
      unfinishedSession: null,
      lastStudyResult: { endedEarly: true, correctCount: 0, incorrectCount: 1, timeoutCount: 1 },
    },
  });
  tick(30_000);
  expect(write).toHaveBeenCalledOnce();
});

test('a background delay expires the displayed card and leaves later unseen cards alone', () => {
  const changeVisibility = seed();
  open();
  begin();
  tick(2000);
  changeVisibility('hidden');
  vi.setSystemTime(start + 60_000);
  tick(1000);
  tick(60_000);
  const loaded = loadStorage();
  expect(loaded).toMatchObject({
    snapshot: {
      cards: [{ id: 'First', nextReviewAt: start + 75_000 }, { id: 'Second', nextReviewAt: start - 2 }, { id: 'Third', nextReviewAt: start - 1 }],
      unfinishedSession: { currentIndex: 1, timeoutCount: 1 },
    },
  });
  changeVisibility('visible');
  expect(screen.getByRole('heading', { name: 'Second' })).toBeTruthy();
  expect(screen.getByRole('timer').textContent).toBe('15 ثانیه باقی‌مانده');
  tick(14_999);
  expect(screen.getByRole('heading', { name: 'Second' })).toBeTruthy();
});

test('reload gives only the current card a fresh deadline and preserves reveal and earlier grades', () => {
  seed();
  const first = open();
  begin();
  fireEvent.click(screen.getByRole('button', { name: 'نمایش پاسخ' }));
  tick(14_999);
  fireEvent.click(screen.getByRole('button', { name: 'بلد بودم' }));
  fireEvent.click(screen.getByRole('button', { name: 'نمایش پاسخ' }));
  tick(10_000);
  expect(screen.getByRole('timer').textContent).toContain('5 ثانیه باقی‌مانده');
  first.unmount();
  open();
  expect(screen.getByText('Second answer')).toBeTruthy();
  expect(screen.getByRole('timer').textContent).toBe('15 ثانیه باقی‌مانده');
  expect(screen.getByText('1 درست · 0 نادرست')).toBeTruthy();
  tick(14_999);
  expect(screen.getByRole('heading', { name: 'Second' })).toBeTruthy();
  tick(1);
  expect(screen.getByRole('heading', { name: 'Third' })).toBeTruthy();
});

test('unmount cleans up timers and visibility callbacks, and ending permits a fresh timed session', () => {
  const changeVisibility = seed();
  const mount = open();
  begin();
  tick(1000);
  mount.unmount();
  const previous = localStorage.getItem(STORAGE_KEY);
  changeVisibility('hidden');
  tick(60_000);
  changeVisibility('visible');
  expect(localStorage.getItem(STORAGE_KEY)).toBe(previous);

  open();
  fireEvent.click(screen.getByRole('button', { name: 'پایان مطالعه' }));
  fireEvent.click(screen.getByRole('button', { name: 'مطالعهٔ تازه' }));
  begin();
  expect(screen.getByRole('timer').textContent).toBe('15 ثانیه باقی‌مانده');
  tick(14_999);
  expect(screen.getByRole('heading', { name: 'First' })).toBeTruthy();
  tick(1);
  expect(screen.getByRole('heading', { name: 'Second' })).toBeTruthy();
  expect(loadStorage()).toMatchObject({ snapshot: { unfinishedSession: { currentIndex: 1, timeoutCount: 1 } } });
});

test('failed timeout saves stay on the same card and retry the original outcome once', () => {
  seed();
  open();
  begin();
  vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
    throw new DOMException('Full', 'QuotaExceededError');
  });
  tick(15_000);
  expect(screen.getByRole('alert').textContent).toMatch(/ذخیره ممکن نبود/);
  expect(screen.getByRole('heading', { name: 'First' })).toBeTruthy();
  tick(30_000);
  expect(screen.getByRole('heading', { name: 'First' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'تلاش دوباره برای ثبت پاسخ' }));
  expect(screen.getByRole('heading', { name: 'Second' })).toBeTruthy();
  expect(loadStorage()).toMatchObject({
    snapshot: {
      cards: [{ id: 'First', nextReviewAt: start + 75_000 }, { id: 'Second' }, { id: 'Third' }],
      unfinishedSession: { incorrectCount: 1, timeoutCount: 1 },
    },
  });
});
